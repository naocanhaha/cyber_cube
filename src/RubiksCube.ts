import * as THREE from 'three';
import Cube from 'cubejs';

// 魔方颜色定义
export const COLORS = {
  WHITE: 0xffffff,   // 上 (U)
  YELLOW: 0xffff00,  // 下 (D)
  RED: 0xff0000,     // 前 (F)
  ORANGE: 0xff8c00,  // 后 (B)
  BLUE: 0x0000ff,    // 右 (R)
  GREEN: 0x00ff00,   // 左 (L)
};

// 面的定义
export type Face = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';

// 旋转方向（使用标准魔方符号）
export type Rotation = 
  'U' | "U'" | 'U2' | 
  'D' | "D'" | 'D2' | 
  'F' | "F'" | 'F2' | 
  'B' | "B'" | 'B2' | 
  'R' | "R'" | 'R2' | 
  'L' | "L'" | 'L2' | 
  'M' | "M'" | 'M2' | 
  'E' | "E'" | 'E2' | 
  'S' | "S'" | 'S2';

// 旋转方向信息
export interface RotationDirection {
  rotation: Rotation;       // 旋转符号
  label: string;            // 显示标签
  axis: THREE.Vector3;      // 旋转轴
  layer: number;            // 层索引
  angle: number;            // 旋转角度 (+/- π/2)
}

// 拖拽状态 - 简化版
export interface DragState {
  isActive: boolean;
  hitCubie: THREE.Mesh | null;
  hitFaceNormal: THREE.Vector3;  // 点击的面法线（世界坐标）
  hitInitialPosition: THREE.Vector3;  // 点击时方块的初始位置
  startScreenPos: { x: number; y: number };
  // 可选的旋转方向（4个）
  availableDirections: RotationDirection[];
  // 当前选中的方向索引
  currentDirectionIndex: number;
}

export class RubiksCube {
  private cubies: THREE.Mesh[] = [];
  private scene: THREE.Scene;
  private cubeSize: number = 1;
  private gap: number = 0.05;
  private isAnimating: boolean = false;
  private animationQueue: Rotation[] = [];
  
  // 状态追踪器（使用cubejs）
  private cubeState: any = null;
  
  // 操作历史记录
  private moveHistory: Rotation[] = [];
  
  // 当前显示颜色映射
  private colorHexMap: Record<string, number> = {};
  
  // 鼠标拖拽相关
  private raycaster: THREE.Raycaster;
  private dragState: DragState;
  private onRotateCallback: ((rotation: Rotation) => void) | null = null;
  private onDirectionChangeCallback: ((directions: RotationDirection[], currentIndex: number, clickX: number, clickY: number) => void) | null = null;
  
  // 临时旋转组
  private rotationGroup: THREE.Group | null = null;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.raycaster = new THREE.Raycaster();
    this.dragState = {
      isActive: false,
      hitCubie: null,
      hitFaceNormal: new THREE.Vector3(),
      hitInitialPosition: new THREE.Vector3(),
      startScreenPos: { x: 0, y: 0 },
      availableDirections: [],
      currentDirectionIndex: -1
    };
    
    // 初始化cubejs状态追踪器
    try {
      // @ts-ignore
      this.cubeState = new Cube();
    } catch (e) {
      console.error('Failed to initialize cubejs:', e);
    }
    this.initializeCube();
  }
  
  // 设置旋转回调
  public setOnRotateCallback(callback: (rotation: Rotation) => void): void {
    this.onRotateCallback = callback;
  }
  
  // 设置方向变化回调
  public setOnDirectionChangeCallback(callback: (directions: RotationDirection[], currentIndex: number, clickX: number, clickY: number) => void): void {
    this.onDirectionChangeCallback = callback;
  }

  // 初始化魔方
  private initializeCube(): void {
    this.rebuildCubies();
  }

  // 销毁并释放小方块资源
  private disposeCubie(cubie: THREE.Mesh): void {
    if (cubie.geometry) {
      cubie.geometry.dispose();
    }
    if (Array.isArray(cubie.material)) {
      cubie.material.forEach(material => material.dispose());
    } else if (cubie.material) {
      (cubie.material as THREE.Material).dispose();
    }
  }

  // 根据当前状态重建所有小方块
  private rebuildCubies(): void {
    // 销毁旧的 cubies
    this.cubies.forEach(cubie => {
      this.scene.remove(cubie);
      this.disposeCubie(cubie);
    });
    this.cubies = [];

    // 获取状态字符串
    let stateStr: string | null = null;
    if (this.cubeState) {
      try {
        // @ts-ignore
        stateStr = this.cubeState.asString();
      } catch (e) {
        console.error('Failed to get cube state string:', e);
      }
    }

    // 解析状态字符串
    let faceStates: Record<string, string[]> | null = null;
    if (stateStr && stateStr.length === 54) {
      const faces = ['U', 'R', 'F', 'D', 'L', 'B'];
      faceStates = {};
      let offset = 0;
      for (const face of faces) {
        faceStates[face] = stateStr.slice(offset, offset + 9).split('');
        offset += 9;
      }
    }

    const STANDARD_COLORS: Record<string, number> = {
      'U': COLORS.WHITE,
      'D': COLORS.YELLOW,
      'F': COLORS.RED,
      'B': COLORS.ORANGE,
      'R': COLORS.BLUE,
      'L': COLORS.GREEN,
    };

    // 重新创建 27 个小方块
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          const cubie = this.createCubie(x, y, z);
          
          if (faceStates) {
            const materials = cubie.material as THREE.MeshStandardMaterial[];
            
            // 右面 (R) - 索引0
            if (x === 1) {
              const stateColor = faceStates['R'][this.getFaceIndex('R', x, y, z)];
              materials[0].color.setHex(this.colorHexMap[stateColor] ?? STANDARD_COLORS[stateColor] ?? COLORS.BLUE);
            }
            
            // 左面 (L) - 索引1
            if (x === -1) {
              const stateColor = faceStates['L'][this.getFaceIndex('L', x, y, z)];
              materials[1].color.setHex(this.colorHexMap[stateColor] ?? STANDARD_COLORS[stateColor] ?? COLORS.GREEN);
            }
            
            // 上面 (U) - 索引2
            if (y === 1) {
              const stateColor = faceStates['U'][this.getFaceIndex('U', x, y, z)];
              materials[2].color.setHex(this.colorHexMap[stateColor] ?? STANDARD_COLORS[stateColor] ?? COLORS.WHITE);
            }
            
            // 下面 (D) - 索引3
            if (y === -1) {
              const stateColor = faceStates['D'][this.getFaceIndex('D', x, y, z)];
              materials[3].color.setHex(this.colorHexMap[stateColor] ?? STANDARD_COLORS[stateColor] ?? COLORS.YELLOW);
            }
            
            // 前面 (F) - 索引4
            if (z === 1) {
              const stateColor = faceStates['F'][this.getFaceIndex('F', x, y, z)];
              materials[4].color.setHex(this.colorHexMap[stateColor] ?? STANDARD_COLORS[stateColor] ?? COLORS.RED);
            }
            
            // 后面 (B) - 索引5
            if (z === -1) {
              const stateColor = faceStates['B'][this.getFaceIndex('B', x, y, z)];
              materials[5].color.setHex(this.colorHexMap[stateColor] ?? STANDARD_COLORS[stateColor] ?? COLORS.ORANGE);
            }
          }
          
          this.cubies.push(cubie);
          this.scene.add(cubie);
        }
      }
    }
  }

  // 创建单个小方块
  private createCubie(x: number, y: number, z: number): THREE.Mesh {
    const geometry = new THREE.BoxGeometry(
      this.cubeSize - this.gap,
      this.cubeSize - this.gap,
      this.cubeSize - this.gap
    );

    // 为每个面创建材质
    const materials: THREE.MeshStandardMaterial[] = [];
    
    // 内部基体颜色
    const baseColor = 0x2a2a2a;
    const baseRoughness = 0.5;
    const baseMetalness = 0.5;

    // 右面 (R) - 蓝色
    materials.push(new THREE.MeshStandardMaterial({
      color: x === 1 ? COLORS.BLUE : baseColor,
      roughness: x === 1 ? 0.3 : baseRoughness,
      metalness: x === 1 ? 0.1 : baseMetalness,
    }));
    
    // 左面 (L) - 绿色
    materials.push(new THREE.MeshStandardMaterial({
      color: x === -1 ? COLORS.GREEN : baseColor,
      roughness: x === -1 ? 0.3 : baseRoughness,
      metalness: x === -1 ? 0.1 : baseMetalness,
    }));
    
    // 上面 (U) - 白色
    materials.push(new THREE.MeshStandardMaterial({
      color: y === 1 ? COLORS.WHITE : baseColor,
      roughness: y === 1 ? 0.3 : baseRoughness,
      metalness: y === 1 ? 0.1 : baseMetalness,
    }));
    
    // 下面 (D) - 黄色
    materials.push(new THREE.MeshStandardMaterial({
      color: y === -1 ? COLORS.YELLOW : baseColor,
      roughness: y === -1 ? 0.3 : baseRoughness,
      metalness: y === -1 ? 0.1 : baseMetalness,
    }));
    
    // 前面 (F) - 红色
    materials.push(new THREE.MeshStandardMaterial({
      color: z === 1 ? COLORS.RED : baseColor,
      roughness: z === 1 ? 0.3 : baseRoughness,
      metalness: z === 1 ? 0.1 : baseMetalness,
    }));
    
    // 后面 (B) - 橙色
    materials.push(new THREE.MeshStandardMaterial({
      color: z === -1 ? COLORS.ORANGE : baseColor,
      roughness: z === -1 ? 0.3 : baseRoughness,
      metalness: z === -1 ? 0.1 : baseMetalness,
    }));

    const cubie = new THREE.Mesh(geometry, materials);
    cubie.position.set(x, y, z);
    cubie.userData = { originalX: x, originalY: y, originalZ: z };
    
    return cubie;
  }

  // 执行旋转
  public async rotate(rotation: Rotation, animate: boolean = true, recordHistory: boolean = true): Promise<void> {
    if (this.isAnimating) {
      this.animationQueue.push(rotation);
      return;
    }

    this.isAnimating = true;

    const axis = this.getRotationAxis(rotation);
    const angle = this.getRotationAngle(rotation);
    const layer = this.getRotationLayer(rotation);
    const layerIndex = this.getLayerIndex(rotation);

    const affectedCubies = this.cubies.filter(cubie => {
      const pos = cubie.position;
      switch (layer) {
        case 'x': return Math.round(pos.x) === layerIndex;
        case 'y': return Math.round(pos.y) === layerIndex;
        case 'z': return Math.round(pos.z) === layerIndex;
        default: return false;
      }
    });

    if (animate) {
      await this.animateRotation(affectedCubies, axis, angle);
    } else {
      affectedCubies.forEach(cubie => {
        cubie.position.applyAxisAngle(axis, angle);
        cubie.rotateOnWorldAxis(axis, angle);
        this.roundPosition(cubie);
      });
    }

    // 更新cubejs状态追踪器（始终更新，保持状态同步）
    if (this.cubeState) {
      try {
        this.cubeState.move(rotation);
        console.log(`[Rotate] ${rotation}, isSolved: ${this.cubeState.isSolved()}`);
      } catch (e) {
        console.error('Failed to update cube state:', e);
      }
    }
    
    // 记录操作历史（仅在需要时）
    if (recordHistory) {
      this.moveHistory.push(rotation);
    }

    this.isAnimating = false;

    if (this.animationQueue.length > 0) {
      const nextRotation = this.animationQueue.shift();
      if (nextRotation) {
        await this.rotate(nextRotation, animate, recordHistory);
      }
    }
  }

  // 将中间层旋转转换为基本层旋转（用于cubejs状态更新）
  // cubejs 支持中间层操作，直接返回即可
  private convertMiddleLayerRotation(rotation: Rotation): string {
    return rotation;
  }

  // 获取旋转轴
  private getRotationAxis(rotation: Rotation): THREE.Vector3 {
    const base = rotation.replace("'", "").replace("2", "");
    switch (base) {
      case 'R': case 'L': case 'M': return new THREE.Vector3(1, 0, 0);
      case 'U': case 'D': case 'E': return new THREE.Vector3(0, 1, 0);
      case 'F': case 'B': case 'S': return new THREE.Vector3(0, 0, 1);
      default: return new THREE.Vector3(0, 1, 0);
    }
  }

  // 获取旋转角度
  private getRotationAngle(rotation: Rotation): number {
    const base = rotation.replace("'", "").replace("2", "");
    const isPrime = rotation.includes("'");
    const isDouble = rotation.includes("2");
    
    let angle = Math.PI / 2;
    if (isDouble) {
      angle = Math.PI;
    }
    
    switch (base) {
      case 'R': case 'U': case 'F': case 'S':
        return isPrime ? angle : -angle;
      case 'L': case 'D': case 'B': case 'M': case 'E':
        return isPrime ? -angle : angle;
      default:
        return angle;
    }
  }

  // 获取旋转层
  private getRotationLayer(rotation: Rotation): string {
    const base = rotation.replace("'", "").replace("2", "");
    switch (base) {
      case 'R': case 'L': case 'M': return 'x';
      case 'U': case 'D': case 'E': return 'y';
      case 'F': case 'B': case 'S': return 'z';
      default: return 'y';
    }
  }

  // 获取层索引
  private getLayerIndex(rotation: Rotation): number {
    const base = rotation.replace("'", "").replace("2", "");
    switch (base) {
      case 'R': return 1;
      case 'L': return -1;
      case 'M': return 0;  // 中间层
      case 'U': return 1;
      case 'D': return -1;
      case 'E': return 0;  // 中间层
      case 'F': return 1;
      case 'B': return -1;
      case 'S': return 0;  // 中间层
      default: return 0;
    }
  }

  // 动画旋转
  private animateRotation(cubies: THREE.Mesh[], axis: THREE.Vector3, angle: number): Promise<void> {
    return new Promise(resolve => {
      // 基础动画时间 200ms
      let duration = 200;
      // 如果是 180 度旋转 (Math.PI)，增加动画时间
      if (Math.abs(angle) > Math.PI / 2 + 0.1) {
        duration = 350; // 180度旋转用时 350ms
      }
      
      const startTime = Date.now();
      let lastProgress = 0;
      
      const animate = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const deltaProgress = progress - lastProgress;
        
        if (deltaProgress > 0) {
          const deltaAngle = angle * deltaProgress;
          cubies.forEach(cubie => {
            cubie.position.applyAxisAngle(axis, deltaAngle);
            cubie.rotateOnWorldAxis(axis, deltaAngle);
          });
        }
        
        lastProgress = progress;

        if (progress < 1) {
          requestAnimationFrame(animate);
        } else {
          cubies.forEach(cubie => this.roundPosition(cubie));
          resolve();
        }
      };

      animate();
    });
  }

  // 四舍五入位置
  private roundPosition(cubie: THREE.Mesh): void {
    cubie.position.x = Math.round(cubie.position.x);
    cubie.position.y = Math.round(cubie.position.y);
    cubie.position.z = Math.round(cubie.position.z);
  }

  // 重置魔方
  public reset(): void {
    // 重置cubejs状态
    try {
      // @ts-ignore
      this.cubeState = new Cube();
    } catch (e) {
      console.error('Failed to reset cube state:', e);
    }
    this.moveHistory = [];
    this.rebuildCubies();
  }
  
  // 设置魔方状态（根据状态字符串）
  public setState(stateString: string): void {
    // stateString格式: UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB
    // 每个面9个字符，顺序为 U, R, F, D, L, B
    
    // 更新cubejs状态
    if (this.cubeState) {
      try {
        // @ts-ignore - 使用 fromString 静态方法
        this.cubeState = Cube.fromString(stateString);
      } catch (e) {
        console.error('Failed to set cube state:', e);
        return;
      }
    }
    
    this.rebuildCubies();
    this.moveHistory = [];
  }
  
  // 获取面索引（根据坐标）
  private getFaceIndex(face: string, x: number, y: number, z: number): number {
    // 魔方面索引布局:
    // 0 1 2
    // 3 4 5
    // 6 7 8
    // 需要根据面的方向转换坐标
    
    let row: number, col: number;
    
    switch (face) {
      case 'U': // 上面向下看 (y=1)
        row = z + 1; // z从-1到1，行从0到2 (后->前)
        col = x + 1; // x从-1到1，列从0到2 (左->右)
        break;
      case 'D': // 下面向上看 (y=-1)
        row = 1 - z; // z从1到-1，行从0到2 (前->后)
        col = x + 1; // x从-1到1，列从0到2 (左->右)
        break;
      case 'F': // 前面向前看
        row = 1 - y;
        col = x + 1;
        break;
      case 'B': // 后面向后看
        row = 1 - y;
        col = 1 - x;
        break;
      case 'R': // 右面向右看
        row = 1 - y;
        col = 1 - z;
        break;
      case 'L': // 左面向左看
        row = 1 - y;
        col = z + 1;
        break;
      default:
        return 4;
    }
    
    return row * 3 + col;
  }

  // 打乱魔方
  public async scramble(moves: number = 20): Promise<Rotation[]> {
    const rotations: Rotation[] = ['U', "U'", 'D', "D'", 'F', "F'", 'B', "B'", 'R', "R'", 'L', "L'"];
    const scrambleSequence: Rotation[] = [];

    for (let i = 0; i < moves; i++) {
      const randomRotation = rotations[Math.floor(Math.random() * rotations.length)];
      scrambleSequence.push(randomRotation);
    }

    for (const rotation of scrambleSequence) {
      await this.rotate(rotation, true, true);
    }

    return scrambleSequence;
  }

  // 获取操作历史
  public getHistory(): Rotation[] {
    return [...this.moveHistory];
  }

  // 清空操作历史
  public clearHistory(): void {
    this.moveHistory = [];
  }

  // 获取逆向操作
  public getInverseRotation(rotation: Rotation): Rotation {
    if (rotation.includes("2")) {
      return rotation; // 180度旋转的逆向还是自身
    } else if (rotation.includes("'")) {
      return rotation.replace("'", "") as Rotation;
    } else {
      return (rotation + "'") as Rotation;
    }
  }

  // 获取逆向还原序列
  public getReverseSolution(): Rotation[] {
    const solution: Rotation[] = [];
    for (let i = this.moveHistory.length - 1; i >= 0; i--) {
      solution.push(this.getInverseRotation(this.moveHistory[i]));
    }
    return solution;
  }

  // 检查是否已还原
  public isSolved(): boolean {
    if (!this.cubeState) {
      return true;
    }
    try {
      return this.cubeState.isSolved();
    } catch (e) {
      console.error('Failed to check solved state:', e);
      return false;
    }
  }
  
  // 设置显示颜色
  public setDisplayColors(colors: Record<string, { color: string; name: string }>): void {
    // 更新颜色映射
    this.colorHexMap = {};
    for (const [face, data] of Object.entries(colors)) {
      this.colorHexMap[face] = parseInt(data.color.replace('#', ''), 16);
    }
    
    // 应用颜色
    this.applyColors();
  }
  
  // 应用当前颜色到所有方块
  private applyColors(): void {
    this.rebuildCubies();
  }
  
  // 获取 cubejs 状态字符串（用于调试）
  public getCubeStateString(): string {
    if (!this.cubeState) {
      return 'no state';
    }
    try {
      // @ts-ignore
      return this.cubeState.asString() || 'solved';
    } catch (e) {
      return 'error: ' + String(e);
    }
  }

  // 获取当前魔方状态（以对象格式返回，用于输入状态弹窗）
  public getCurrentState(): { [face: string]: string[] } {
    const result: { [face: string]: string[] } = {
      'U': ['U', 'U', 'U', 'U', 'U', 'U', 'U', 'U', 'U'],
      'R': ['R', 'R', 'R', 'R', 'R', 'R', 'R', 'R', 'R'],
      'F': ['F', 'F', 'F', 'F', 'F', 'F', 'F', 'F', 'F'],
      'D': ['D', 'D', 'D', 'D', 'D', 'D', 'D', 'D', 'D'],
      'L': ['L', 'L', 'L', 'L', 'L', 'L', 'L', 'L', 'L'],
      'B': ['B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B'],
    };
    
    if (!this.cubeState) {
      return result;
    }
    
    try {
      // @ts-ignore
      const stateStr = this.cubeState.asString();
      if (stateStr && stateStr.length === 54) {
        const faces = ['U', 'R', 'F', 'D', 'L', 'B'];
        let offset = 0;
        for (const face of faces) {
          result[face] = stateStr.slice(offset, offset + 9).split('');
          offset += 9;
        }
      }
    } catch (e) {
      console.error('Failed to get current state:', e);
    }
    
    return result;
  }

  // 获取当前状态的Kociemba最优解
  public getKociembaSolution(): string | null {
    if (!this.cubeState) {
      return null;
    }
    try {
      // 先检查是否已还原
      if (this.cubeState.isSolved()) {
        return '';  // 已还原，返回空字符串
      }
      
      // 迭代加深搜索，寻找最短解
      // 上帝之数是20，我们从20开始尝试，逐步增加深度
      // 这样可以确保找到尽可能短的解，而不是直接回退到长解
      for (let depth = 20; depth <= 25; depth++) {
        try {
          // @ts-ignore
          const solution = this.cubeState.solve(depth);
          // 如果返回了有效解，直接返回
          if (solution && solution.length > 0) {
            console.log(`Found solution with depth ${depth}: ${solution}`);
            return solution;
          }
        } catch (e) {
          // 当前深度无解，继续尝试下一深度
          // console.log(`No solution with depth ${depth}`);
        }
      }
      
      // 如果 25 步内都找不到，使用默认求解（可能会比较长）
      console.warn('Optimization failed within 25 steps, falling back to default solver');
      return this.cubeState.solve();
      
    } catch (e) {
      console.error('Failed to get solution:', e);
      return null;
    }
  }

  // ============ 鼠标交互方法 ============
  
  // 检测鼠标是否悬停在魔方上
  public intersectCubie(mouse: THREE.Vector2, camera: THREE.Camera): { cubie: THREE.Mesh; faceNormal: THREE.Vector3; point: THREE.Vector3 } | null {
    this.raycaster.setFromCamera(mouse, camera);
    const intersects = this.raycaster.intersectObjects(this.cubies);
    
    if (intersects.length > 0) {
      const intersect = intersects[0];
      const cubie = intersect.object as THREE.Mesh;
      const faceNormal = intersect.face?.normal.clone() || new THREE.Vector3();
      
      // 将法线转换到世界坐标
      faceNormal.transformDirection(cubie.matrixWorld);
      faceNormal.normalize();
      
      return { 
        cubie, 
        faceNormal,
        point: intersect.point.clone()
      };
    }
    
    return null;
  }
  
  // 高亮方块
  private highlightCubie(cubie: THREE.Mesh, highlight: boolean): void {
    const materials = (cubie.material as THREE.MeshStandardMaterial[]);
    materials.forEach(mat => {
      if (highlight) {
        mat.emissive = new THREE.Color(0x333333);
      } else {
        mat.emissive = new THREE.Color(0x000000);
      }
    });
  }
  
  // 开始拖拽 - 简化版：点击后高亮并计算可选方向
  public startDrag(mouse: THREE.Vector2, camera: THREE.Camera, screenX: number, screenY: number): boolean {
    if (this.isAnimating) return false;
    
    const result = this.intersectCubie(mouse, camera);
    if (!result) return false;
    
    // 高亮方块
    this.highlightCubie(result.cubie, true);
    
    // 计算可能的旋转方向（4个）
    const directions = this.calculateAvailableDirections(
      result.cubie.position.clone(),
      result.faceNormal
    );
    
    this.dragState = {
      isActive: true,
      hitCubie: result.cubie,
      hitFaceNormal: result.faceNormal.clone(),
      hitInitialPosition: result.cubie.position.clone(),
      startScreenPos: { x: screenX, y: screenY },
      availableDirections: directions,
      currentDirectionIndex: -1
    };
    
    // 通知UI显示方向指示器
    if (this.onDirectionChangeCallback) {
      this.onDirectionChangeCallback(directions, -1, screenX, screenY);
    }
    
    return true;
  }
  
  // 根据点击位置和面法线计算可选的旋转方向
  private calculateAvailableDirections(hitPos: THREE.Vector3, faceNormal: THREE.Vector3): RotationDirection[] {
    const directions: RotationDirection[] = [];
    const absX = Math.abs(faceNormal.x);
    const absY = Math.abs(faceNormal.y);
    const absZ = Math.abs(faceNormal.z);
    
    // 根据点击的面确定可能的旋转
    if (absY >= absX && absY >= absZ) {
      // 点击上/下面 (U/D)
      const layer = Math.round(hitPos.y);
      if (layer === 1) {
        // U面：可以旋转 U/U' 或该列的 R/L/F/B
        directions.push({ rotation: 'U', label: 'U', axis: new THREE.Vector3(0, 1, 0), layer: 1, angle: -Math.PI / 2 });
        directions.push({ rotation: "U'", label: "U'", axis: new THREE.Vector3(0, 1, 0), layer: 1, angle: Math.PI / 2 });
      } else if (layer === -1) {
        // D面
        directions.push({ rotation: 'D', label: 'D', axis: new THREE.Vector3(0, 1, 0), layer: -1, angle: Math.PI / 2 });
        directions.push({ rotation: "D'", label: "D'", axis: new THREE.Vector3(0, 1, 0), layer: -1, angle: -Math.PI / 2 });
      }
      // 添加列旋转
      const colX = Math.round(hitPos.x);
      if (colX === 1) {
        directions.push({ rotation: 'R', label: 'R', axis: new THREE.Vector3(1, 0, 0), layer: 1, angle: -Math.PI / 2 });
        directions.push({ rotation: "R'", label: "R'", axis: new THREE.Vector3(1, 0, 0), layer: 1, angle: Math.PI / 2 });
      } else if (colX === -1) {
        directions.push({ rotation: 'L', label: 'L', axis: new THREE.Vector3(1, 0, 0), layer: -1, angle: Math.PI / 2 });
        directions.push({ rotation: "L'", label: "L'", axis: new THREE.Vector3(1, 0, 0), layer: -1, angle: -Math.PI / 2 });
      } else {
        directions.push({ rotation: 'M', label: 'M', axis: new THREE.Vector3(1, 0, 0), layer: 0, angle: Math.PI / 2 });
        directions.push({ rotation: "M'", label: "M'", axis: new THREE.Vector3(1, 0, 0), layer: 0, angle: -Math.PI / 2 });
      }
    } else if (absX >= absY && absX >= absZ) {
      // 点击左/右面 (L/R)
      const layer = Math.round(hitPos.x);
      if (layer === 1) {
        directions.push({ rotation: 'R', label: 'R', axis: new THREE.Vector3(1, 0, 0), layer: 1, angle: -Math.PI / 2 });
        directions.push({ rotation: "R'", label: "R'", axis: new THREE.Vector3(1, 0, 0), layer: 1, angle: Math.PI / 2 });
      } else if (layer === -1) {
        directions.push({ rotation: 'L', label: 'L', axis: new THREE.Vector3(1, 0, 0), layer: -1, angle: Math.PI / 2 });
        directions.push({ rotation: "L'", label: "L'", axis: new THREE.Vector3(1, 0, 0), layer: -1, angle: -Math.PI / 2 });
      }
      // 添加行旋转
      const colZ = Math.round(hitPos.z);
      if (colZ === 1) {
        directions.push({ rotation: 'F', label: 'F', axis: new THREE.Vector3(0, 0, 1), layer: 1, angle: -Math.PI / 2 });
        directions.push({ rotation: "F'", label: "F'", axis: new THREE.Vector3(0, 0, 1), layer: 1, angle: Math.PI / 2 });
      } else if (colZ === -1) {
        directions.push({ rotation: 'B', label: 'B', axis: new THREE.Vector3(0, 0, 1), layer: -1, angle: Math.PI / 2 });
        directions.push({ rotation: "B'", label: "B'", axis: new THREE.Vector3(0, 0, 1), layer: -1, angle: -Math.PI / 2 });
      } else {
        directions.push({ rotation: 'S', label: 'S', axis: new THREE.Vector3(0, 0, 1), layer: 0, angle: -Math.PI / 2 });
        directions.push({ rotation: "S'", label: "S'", axis: new THREE.Vector3(0, 0, 1), layer: 0, angle: Math.PI / 2 });
      }
    } else {
      // 点击前/后面 (F/B)
      const layer = Math.round(hitPos.z);
      if (layer === 1) {
        directions.push({ rotation: 'F', label: 'F', axis: new THREE.Vector3(0, 0, 1), layer: 1, angle: -Math.PI / 2 });
        directions.push({ rotation: "F'", label: "F'", axis: new THREE.Vector3(0, 0, 1), layer: 1, angle: Math.PI / 2 });
      } else if (layer === -1) {
        directions.push({ rotation: 'B', label: 'B', axis: new THREE.Vector3(0, 0, 1), layer: -1, angle: Math.PI / 2 });
        directions.push({ rotation: "B'", label: "B'", axis: new THREE.Vector3(0, 0, 1), layer: -1, angle: -Math.PI / 2 });
      }
      // 添加行旋转
      const colY = Math.round(hitPos.y);
      if (colY === 1) {
        directions.push({ rotation: 'U', label: 'U', axis: new THREE.Vector3(0, 1, 0), layer: 1, angle: -Math.PI / 2 });
        directions.push({ rotation: "U'", label: "U'", axis: new THREE.Vector3(0, 1, 0), layer: 1, angle: Math.PI / 2 });
      } else if (colY === -1) {
        directions.push({ rotation: 'D', label: 'D', axis: new THREE.Vector3(0, 1, 0), layer: -1, angle: Math.PI / 2 });
        directions.push({ rotation: "D'", label: "D'", axis: new THREE.Vector3(0, 1, 0), layer: -1, angle: -Math.PI / 2 });
      } else {
        directions.push({ rotation: 'E', label: 'E', axis: new THREE.Vector3(0, 1, 0), layer: 0, angle: Math.PI / 2 });
        directions.push({ rotation: "E'", label: "E'", axis: new THREE.Vector3(0, 1, 0), layer: 0, angle: -Math.PI / 2 });
      }
    }
    
    return directions;
  }
  
  // 处理鼠标移动 - 根据角度确定选择的方向
  public handleDragMove(screenX: number, screenY: number): void {
    if (!this.dragState.isActive || this.isAnimating) return;
    if (this.dragState.availableDirections.length === 0) return;
    
    const deltaX = screenX - this.dragState.startScreenPos.x;
    const deltaY = screenY - this.dragState.startScreenPos.y;
    
    // 移动距离阈值
    const MOVE_THRESHOLD = 30;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    
    const clickX = this.dragState.startScreenPos.x;
    const clickY = this.dragState.startScreenPos.y;
    
    if (distance < MOVE_THRESHOLD) {
      // 未超过阈值，取消选择
      if (this.dragState.currentDirectionIndex !== -1) {
        this.dragState.currentDirectionIndex = -1;
        if (this.onDirectionChangeCallback) {
          this.onDirectionChangeCallback(this.dragState.availableDirections, -1, clickX, clickY);
        }
      }
      return;
    }
    
    // 计算角度（0度为右，逆时针为正）
    const angle = Math.atan2(-deltaY, deltaX); // Y轴向下为正，所以取负
    const degrees = ((angle * 180 / Math.PI) + 360) % 360;
    
    // 将360度划分为4个扇区（每个90度），对应4个方向
    // 扇区0: 315-45度 (右), 扇区1: 45-135度 (上), 扇区2: 135-225度 (左), 扇区3: 225-315度 (下)
    let sector: number;
    if (degrees >= 315 || degrees < 45) {
      sector = 0;
    } else if (degrees >= 45 && degrees < 135) {
      sector = 1;
    } else if (degrees >= 135 && degrees < 225) {
      sector = 2;
    } else {
      sector = 3;
    }
    
    // 更新选中的方向
    if (this.dragState.currentDirectionIndex !== sector) {
      this.dragState.currentDirectionIndex = sector;
      if (this.onDirectionChangeCallback) {
        this.onDirectionChangeCallback(this.dragState.availableDirections, sector, clickX, clickY);
      }
    }
  }
  
  // 结束拖拽 - 执行选中的旋转
  public async endDrag(): Promise<Rotation | null> {
    if (!this.dragState.isActive) return null;
    
    // 取消高亮
    if (this.dragState.hitCubie) {
      this.highlightCubie(this.dragState.hitCubie, false);
    }
    
    const selectedIndex = this.dragState.currentDirectionIndex;
    const directions = this.dragState.availableDirections;
    
    // 如果没有选中方向，直接重置
    if (selectedIndex < 0 || selectedIndex >= directions.length) {
      this.resetDragState();
      return null;
    }
    
    const selected = directions[selectedIndex];
    
    // 重置状态
    this.resetDragState();
    
    // 执行旋转
    await this.executeRotation(selected.rotation);
    
    return selected.rotation;
  }
  
  // 执行旋转动画
  private async executeRotation(rotation: Rotation): Promise<void> {
    if (this.isAnimating) return;
    
    const { axis, layer, angle } = this.getRotationParams(rotation);
    
    // 获取受影响的方块
    const affectedCubies = this.cubies.filter(cubie => {
      const pos = cubie.position;
      if (Math.abs(axis.x) > 0.5) return Math.round(pos.x) === layer;
      if (Math.abs(axis.y) > 0.5) return Math.round(pos.y) === layer;
      return Math.round(pos.z) === layer;
    });
    
    // 执行动画
    await this.animateRotation(affectedCubies, axis, angle);
    
    // 更新状态
    this.updateCubeState(rotation);
    this.moveHistory.push(rotation);
    
    if (this.onRotateCallback) {
      this.onRotateCallback(rotation);
    }
  }
  
  // 获取旋转参数
  private getRotationParams(rotation: Rotation): { axis: THREE.Vector3; layer: number; angle: number } {
    const params: Record<string, { axis: THREE.Vector3; layer: number; angle: number }> = {
      'U':  { axis: new THREE.Vector3(0, 1, 0), layer: 1, angle: -Math.PI / 2 },
      "U'": { axis: new THREE.Vector3(0, 1, 0), layer: 1, angle: Math.PI / 2 },
      'D':  { axis: new THREE.Vector3(0, 1, 0), layer: -1, angle: Math.PI / 2 },
      "D'": { axis: new THREE.Vector3(0, 1, 0), layer: -1, angle: -Math.PI / 2 },
      'R':  { axis: new THREE.Vector3(1, 0, 0), layer: 1, angle: -Math.PI / 2 },
      "R'": { axis: new THREE.Vector3(1, 0, 0), layer: 1, angle: Math.PI / 2 },
      'L':  { axis: new THREE.Vector3(1, 0, 0), layer: -1, angle: Math.PI / 2 },
      "L'": { axis: new THREE.Vector3(1, 0, 0), layer: -1, angle: -Math.PI / 2 },
      'F':  { axis: new THREE.Vector3(0, 0, 1), layer: 1, angle: -Math.PI / 2 },
      "F'": { axis: new THREE.Vector3(0, 0, 1), layer: 1, angle: Math.PI / 2 },
      'B':  { axis: new THREE.Vector3(0, 0, 1), layer: -1, angle: Math.PI / 2 },
      "B'": { axis: new THREE.Vector3(0, 0, 1), layer: -1, angle: -Math.PI / 2 },
      'M':  { axis: new THREE.Vector3(1, 0, 0), layer: 0, angle: Math.PI / 2 },
      "M'": { axis: new THREE.Vector3(1, 0, 0), layer: 0, angle: -Math.PI / 2 },
      'E':  { axis: new THREE.Vector3(0, 1, 0), layer: 0, angle: Math.PI / 2 },
      "E'": { axis: new THREE.Vector3(0, 1, 0), layer: 0, angle: -Math.PI / 2 },
      'S':  { axis: new THREE.Vector3(0, 0, 1), layer: 0, angle: -Math.PI / 2 },
      "S'": { axis: new THREE.Vector3(0, 0, 1), layer: 0, angle: Math.PI / 2 },
    };
    return params[rotation];
  }
  
  // 更新魔方状态
  private updateCubeState(rotation: Rotation): void {
    if (!this.cubeState) return;
    
    try {
      this.cubeState.move(rotation);
      console.log(`[Rotate] ${rotation}, isSolved: ${this.cubeState.isSolved()}`);
    } catch (e) {
      console.error('Failed to update cube state:', e);
    }
  }
  
  // 重置拖拽状态
  private resetDragState(): void {
    // 通知UI隐藏方向指示器
    if (this.onDirectionChangeCallback) {
      this.onDirectionChangeCallback([], -1, 0, 0);
    }
    
    this.dragState.isActive = false;
    this.dragState.hitCubie = null;
    this.dragState.availableDirections = [];
    this.dragState.currentDirectionIndex = -1;
  }
  
  // 判断是否正在拖拽
  public isDragActive(): boolean {
    return this.dragState.isActive;
  }
  
  // 取消拖拽
  public async cancelDrag(): Promise<void> {
    if (!this.dragState.hitCubie) return;
    
    // 取消高亮
    this.highlightCubie(this.dragState.hitCubie, false);
    this.resetDragState();
  }
}
