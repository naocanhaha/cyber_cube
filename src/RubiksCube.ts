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

// 拖拽状态 - 增强版
export interface DragState {
  isActive: boolean;
  hitCubie: THREE.Mesh | null;
  hitFaceNormal: THREE.Vector3;  // 点击的面法线（世界坐标）
  startScreenPos: THREE.Vector2; // 拖拽起始屏幕坐标
  currentScreenPos: THREE.Vector2; // 当前屏幕坐标
  
  // 拖拽锁定状态
  isLocked: boolean;             // 是否已锁定旋转轴
  rotationAxis: THREE.Vector3 | null; // 锁定的旋转轴 (世界坐标)
  rotationLayer: number;         // 旋转层级 (x/y/z 坐标值)
  rotationGroup: THREE.Group | null; // 临时旋转组
  currentAngle: number;          // 当前旋转角度
  
  // 辅助信息
  moveAxis: THREE.Vector3 | null; // 鼠标移动方向对应的世界轴
}

export class RubiksCube {
  private cubies: THREE.Mesh[] = [];
  private scene: THREE.Scene;
  private cubeSize: number = 1;
  private gap: number = 0.05;
  private isAnimating: boolean = false;
  private animationQueue: Rotation[] = [];
  
  // 状态追踪器（使用cubejs）
  private cubeState: any;
  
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
      startScreenPos: new THREE.Vector2(),
      currentScreenPos: new THREE.Vector2(),
      isLocked: false,
      rotationAxis: null,
      rotationLayer: 0,
      rotationGroup: null,
      currentAngle: 0,
      moveAxis: null
    };
    
    // 初始化cubejs状态追踪器
    try {
      // @ts-ignore
      this.cubeState = new Cube();
      // @ts-ignore
      Cube.initSolver();
    } catch (e) {
      console.error('Failed to initialize cubejs:', e);
    }
    this.initializeCube();
  }
  
  // 设置旋转回调
  public setOnRotateCallback(callback: (rotation: Rotation) => void): void {
    this.onRotateCallback = callback;
  }
  
  // 设置方向变化回调（不再使用，保留接口兼容）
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
  
  // 开始拖拽
  public startDrag(mouse: THREE.Vector2, camera: THREE.Camera, screenX: number, screenY: number): boolean {
    if (this.isAnimating) return false;
    
    const result = this.intersectCubie(mouse, camera);
    if (!result) return false;
    
    // 初始化拖拽状态
    this.dragState = {
      isActive: true,
      hitCubie: result.cubie,
      hitFaceNormal: result.faceNormal.clone(),
      startScreenPos: new THREE.Vector2(screenX, screenY),
      currentScreenPos: new THREE.Vector2(screenX, screenY),
      isLocked: false,
      rotationAxis: null,
      rotationLayer: 0,
      rotationGroup: null,
      currentAngle: 0,
      moveAxis: null
    };
    
    // 高亮被点击的方块（可选）
    // this.highlightCubie(result.cubie, true);
    
    return true;
  }

  // 辅助方法：将世界向量投影到屏幕空间
  private projectVectorToScreen(vector: THREE.Vector3, camera: THREE.Camera): THREE.Vector2 {
    const v = vector.clone();
    v.project(camera);
    // 注意：这里的v是NDC坐标 (-1到1)
    // 实际上我们需要的是方向，所以直接用NDC方向即可，或者转换到屏幕像素空间
    // 为了与screenX/Y一致，我们只关心相对方向，所以NDC足够
    return new THREE.Vector2(v.x, -v.y).normalize(); // y轴在屏幕上是向下的，project后y向上，所以取反
  }

  // 处理拖拽移动
  public handleDragMove(screenX: number, screenY: number, camera: THREE.Camera): void {
    if (!this.dragState.isActive || this.isAnimating) return;
    
    this.dragState.currentScreenPos.set(screenX, screenY);
    const deltaX = screenX - this.dragState.startScreenPos.x;
    const deltaY = screenY - this.dragState.startScreenPos.y;
    
    // 如果尚未锁定旋转轴
    if (!this.dragState.isLocked) {
      // 移动距离阈值
      const MOVE_THRESHOLD = 10;
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
      
      if (distance < MOVE_THRESHOLD) return;
      
      // 确定旋转轴
      this.determineRotationAxis(deltaX, deltaY, camera);
    } 
    
    // 如果已锁定，更新旋转角度
    if (this.dragState.isLocked && this.dragState.rotationAxis && this.dragState.rotationGroup) {
      this.updateDragRotation(deltaX, deltaY, camera);
    }
  }

  // 确定旋转轴
  private determineRotationAxis(deltaX: number, deltaY: number, camera: THREE.Camera): void {
    const normal = this.dragState.hitFaceNormal;
    const moveVector = new THREE.Vector2(deltaX, deltaY).normalize();
    
    // 定义可能的移动轴（世界坐标）
    // 对于每个面法线，有两个正交的世界轴可供移动
    let axis1: THREE.Vector3, axis2: THREE.Vector3;
    
    if (Math.abs(normal.x) > 0.5) { // R/L 面 (Normal X) -> 移动 Y 或 Z
      axis1 = new THREE.Vector3(0, 1, 0); // Y
      axis2 = new THREE.Vector3(0, 0, 1); // Z
    } else if (Math.abs(normal.y) > 0.5) { // U/D 面 (Normal Y) -> 移动 X 或 Z
      axis1 = new THREE.Vector3(1, 0, 0); // X
      axis2 = new THREE.Vector3(0, 0, 1); // Z
    } else { // F/B 面 (Normal Z) -> 移动 X 或 Y
      axis1 = new THREE.Vector3(1, 0, 0); // X
      axis2 = new THREE.Vector3(0, 1, 0); // Y
    }
    
    // 投影到屏幕空间
    const screenAxis1 = this.projectVectorToScreen(axis1, camera);
    const screenAxis2 = this.projectVectorToScreen(axis2, camera);
    
    // 计算点积（相似度）
    const dot1 = Math.abs(moveVector.dot(screenAxis1));
    const dot2 = Math.abs(moveVector.dot(screenAxis2));
    
    // 选择对齐度更高的轴作为移动轴
    // 注意：移动轴决定了旋转轴
    // 如果沿 axis1 移动，则绕 axis2 旋转（或其叉积方向）
    // 对于魔方：
    // 沿 Y 移动 -> 绕 Z (或 X? 取决于面) 旋转
    // 让我们简化：移动轴和旋转轴是正交的（并且都在面上）
    
    let moveAxis: THREE.Vector3;
    let rotationAxis: THREE.Vector3;
    
    if (dot1 > dot2) {
      moveAxis = axis1;
      // 旋转轴是面法线和移动轴的叉积
      rotationAxis = new THREE.Vector3().crossVectors(moveAxis, normal).normalize();
      // 修正：确保旋转轴是主要轴之一 (X, Y, Z)
      rotationAxis.x = Math.round(rotationAxis.x);
      rotationAxis.y = Math.round(rotationAxis.y);
      rotationAxis.z = Math.round(rotationAxis.z);
    } else {
      moveAxis = axis2;
      rotationAxis = new THREE.Vector3().crossVectors(moveAxis, normal).normalize();
      rotationAxis.x = Math.round(rotationAxis.x);
      rotationAxis.y = Math.round(rotationAxis.y);
      rotationAxis.z = Math.round(rotationAxis.z);
    }
    
    // 锁定状态
    this.dragState.isLocked = true;
    this.dragState.moveAxis = moveAxis;
    this.dragState.rotationAxis = rotationAxis;
    
    // 确定旋转层
    const pos = this.dragState.hitCubie!.position;
    if (Math.abs(rotationAxis.x) > 0.5) this.dragState.rotationLayer = Math.round(pos.x);
    else if (Math.abs(rotationAxis.y) > 0.5) this.dragState.rotationLayer = Math.round(pos.y);
    else this.dragState.rotationLayer = Math.round(pos.z);
    
    // 检查是否为中间层 (layer === 0)
    // 如果是中间层，则不启动拖拽，以保证求解器状态的一致性
    if (this.dragState.rotationLayer === 0) {
      console.warn('Middle layer rotation is disabled to maintain solver state consistency');
      this.dragState.isLocked = false;
      this.dragState.rotationAxis = null;
      return;
    }
    
    // 初始化旋转组
    this.initRotationGroup();
  }

  // 初始化旋转组
  private initRotationGroup(): void {
    if (!this.dragState.rotationAxis) return;
    
    const axis = this.dragState.rotationAxis;
    const layer = this.dragState.rotationLayer;
    
    // 找到所有在同一层的方块
    const affectedCubies = this.cubies.filter(cubie => {
      const pos = cubie.position;
      if (Math.abs(axis.x) > 0.5) return Math.round(pos.x) === layer;
      if (Math.abs(axis.y) > 0.5) return Math.round(pos.y) === layer;
      return Math.round(pos.z) === layer;
    });
    
    // 创建临时组
    this.rotationGroup = new THREE.Group();
    this.rotationGroup.rotation.set(0, 0, 0); // 确保初始旋转为0
    this.scene.add(this.rotationGroup);
    
    // 将方块添加到组中（保持世界变换）
    affectedCubies.forEach(cubie => {
      this.rotationGroup!.attach(cubie);
    });
    
    this.dragState.rotationGroup = this.rotationGroup;
  }

  // 更新拖拽旋转
  private updateDragRotation(deltaX: number, deltaY: number, camera: THREE.Camera): void {
    if (!this.dragState.moveAxis || !this.dragState.rotationGroup || !this.dragState.rotationAxis) return;
    
    // 计算移动向量在屏幕移动轴上的投影长度
    const screenMoveAxis = this.projectVectorToScreen(this.dragState.moveAxis, camera);
    const moveVector = new THREE.Vector2(deltaX, deltaY);
    
    // 投影长度 (带符号)
    // 修正方向：我们需要根据面法线和相机视角来确定正负
    // 简单做法：
    // 1. 计算鼠标移动向量
    // 2. 投影到屏幕移动轴
    // 3. 根据投影长度计算角度
    
    // 灵敏度：100像素 = 90度
    const PIXELS_PER_90_DEG = 150;
    const projection = moveVector.dot(screenMoveAxis);
    
    // 角度计算
    // 需要根据面法线方向调整符号，以符合右手定则
    // 这是一个复杂的几何问题，通常通过试错或严格的向量分析解决
    // 这里使用一个系数，稍后可能需要根据具体轴调整
    
    let angle = -(projection / PIXELS_PER_90_DEG) * (Math.PI / 2);
    
    // 修正旋转方向
    // 旋转轴 cross 移动轴 = 法线 -> 正向
    // 但是屏幕投影可能反向
    // 我们观察：
    // 比如 F 面 (Z=1)，沿 X 移动 (moveAxis=X)。旋转轴应该是 -Y (绕Y轴逆时针看起来像沿X移动)
    // (1,0,0) cross (0,0,1) = (0,-1,0). 
    // rotationAxis 是 (moveAxis x Normal). 
    // 如果 moveAxis=(1,0,0), Normal=(0,0,1) -> rotAxis=(0,-1,0).
    // 如果我们绕 (0,-1,0) 旋转正角度，F面的点会向 X 正向移动。
    // 所以逻辑是对的。
    // 但是 screenMoveAxis 的方向和 projectVectorToScreen 有关。
    // projectVectorToScreen 只是方向。
    // 如果 projection 是正的，说明鼠标沿着 moveAxis 正向移动。
    // 那么应该产生正向位移。
    
    // 还有一个问题：camera 位置。如果是背面，屏幕移动方向可能反向。
    // projectVectorToScreen 处理了透视，但没有处理“背面”。
    // 不过由于我们只在可见面上操作，应该没问题。
    
    // 实时更新旋转
    const axis = this.dragState.rotationAxis;
    if (this.rotationGroup) {
      this.rotationGroup.rotation.set(0, 0, 0); // 重置
      this.rotationGroup.rotateOnWorldAxis(axis, angle);
    }
    
    this.dragState.currentAngle = angle;
  }
  
  // 结束拖拽
  public async endDrag(): Promise<Rotation | null> {
    if (!this.dragState.isActive) return null;
    
    // 如果没有锁定，直接取消
    if (!this.dragState.isLocked || !this.dragState.rotationGroup || !this.dragState.rotationAxis) {
      this.dragState.isActive = false;
      return null;
    }
    
    const currentAngle = this.dragState.currentAngle;
    const group = this.dragState.rotationGroup;
    const axis = this.dragState.rotationAxis;
    
    // 计算最近的90度倍数
    const snapAngle = Math.round(currentAngle / (Math.PI / 2)) * (Math.PI / 2);
    
    // 动画吸附
    await this.animateSnap(group, axis, currentAngle, snapAngle);
    
    // 将方块放回场景
    // 注意：attach/detach 会自动处理变换矩阵
    // 我们需要先获取所有子对象，因为 detach 会修改 children 数组
    const children = [...group.children];
    children.forEach(child => {
      this.scene.attach(child);
      this.roundPosition(child as THREE.Mesh);
    });
    
    // 移除组
    this.scene.remove(group);
    this.dragState.rotationGroup = null;
    this.rotationGroup = null;
    this.dragState.isActive = false;
    this.dragState.isLocked = false;
    
    // 只有当旋转了 90 度倍数且不为 0 时才更新逻辑状态
    if (Math.abs(snapAngle) > 0.1) {
      // 确定旋转符号
      // 此时 cubies 已经物理旋转了。我们需要更新 cubejs 状态
      // 根据 axis 和 angle 生成 Rotation 字符串
      const rotation = this.getRotationFromAxisAngle(axis, snapAngle, this.dragState.rotationLayer);
      if (rotation) {
        this.updateCubeState(rotation);
        this.moveHistory.push(rotation);
        return rotation;
      }
    }
    
    return null;
  }

  // 动画吸附
  private animateSnap(group: THREE.Group, axis: THREE.Vector3, startAngle: number, endAngle: number): Promise<void> {
    return new Promise(resolve => {
      const duration = 150;
      const startTime = Date.now();
      
      const animate = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // 缓动函数
        const ease = 1 - Math.pow(1 - progress, 3);
        
        const current = startAngle + (endAngle - startAngle) * ease;
        
        group.rotation.set(0, 0, 0);
        group.rotateOnWorldAxis(axis, current);
        
        if (progress < 1) {
          requestAnimationFrame(animate);
        } else {
          resolve();
        }
      };
      
      animate();
    });
  }

  // 根据轴和角度获取 Rotation 字符串
  private getRotationFromAxisAngle(axis: THREE.Vector3, angle: number, layer: number): Rotation | null {
    // 标准化旋转轴和角度：确保轴是正向的 (1,0,0), (0,1,0), (0,0,1)
    // 如果轴是负向的，反转角度
    let normalizedAngle = angle;
    if (axis.x < -0.5 || axis.y < -0.5 || axis.z < -0.5) {
      normalizedAngle = -angle;
    }
    
    // 规范化角度到 (-PI, PI]
    let normAngle = normalizedAngle % (Math.PI * 2);
    if (normAngle > Math.PI) normAngle -= Math.PI * 2;
    if (normAngle <= -Math.PI) normAngle += Math.PI * 2;
    
    // 确定圈数 (1=90, 2=180, -1=-90)
    const turns = Math.round(normAngle / (Math.PI / 2));
    if (turns === 0) return null;
    
    let face: string = '';
    
    // 确定面 (使用绝对值判断轴)
    if (Math.abs(axis.x) > 0.5) { // X轴
      if (layer === 1) face = 'R';
      else if (layer === -1) face = 'L';
      else face = 'M';
    } else if (Math.abs(axis.y) > 0.5) { // Y轴
      if (layer === 1) face = 'U';
      else if (layer === -1) face = 'D';
      else face = 'E';
    } else { // Z轴
      if (layer === 1) face = 'F';
      else if (layer === -1) face = 'B';
      else face = 'S';
    }
    
    if (!face) return null;
    
    // 确定后缀
    // 注意：不同面的正向旋转定义可能不同
    // R, U, F 的正向旋转符合右手定则（绕轴逆时针）
    // L, D, B 的正向旋转符合左手定则（或者说是从外部看的顺时针）
    // Three.js 的旋转是数学上的右手定则
    
    // 标准魔方符号定义：
    // R: 绕 X 轴逆时针 (从右看顺时针? 不，R是从右面看顺时针)
    // 让我理一下标准符号：
    // R: 右面顺时针。从右向左看(X轴负向)，顺时针。其实是绕 X 轴负向旋转90度。即 angle = -PI/2
    // L: 左面顺时针。从左向右看(X轴正向)，顺时针。其实是绕 X 轴正向旋转90度。即 angle = PI/2
    // U: 上面顺时针。绕 Y 轴负向。angle = -PI/2
    // D: 下面顺时针。绕 Y 轴正向。angle = PI/2
    // F: 前面顺时针。绕 Z 轴负向。angle = -PI/2
    // B: 后面顺时针。绕 Z 轴正向。angle = PI/2
    
    // 我们的 axis 是世界轴 (1,0,0), (0,1,0), (0,0,1)。
    // rotateOnWorldAxis(axis, angle) 使用右手定则：拇指指向 axis，四指弯曲方向为正角度。
    
    // 映射表:
    // Axis X (1,0,0): Positive Angle -> L' (L inverse) or R (R normal)?
    // R normal: Right face clockwise. Axis points out of Right face (X+). Clockwise around X+ is Negative Angle.
    // So R = -PI/2 around X.
    // L normal: Left face clockwise. Axis points out of Left face (X-). Clockwise around X- is Positive Angle around X+.
    // So L = PI/2 around X.
    
    // 总结:
    // X轴: -PI/2 -> R, +PI/2 -> R'
    //      +PI/2 -> L, -PI/2 -> L'
    //      -PI/2 -> M', +PI/2 -> M (M follows L direction convention usually? No, M follows L)
    
    // Y轴: -PI/2 -> U, +PI/2 -> U'
    //      +PI/2 -> D, -PI/2 -> D'
    //      -PI/2 -> E', +PI/2 -> E (E follows D)
    
    // Z轴: -PI/2 -> F, +PI/2 -> F'
    //      +PI/2 -> B, -PI/2 -> B'
    //      -PI/2 -> S, +PI/2 -> S' (S follows F)
    
    let suffix = '';
    const isNegative90 = turns === -1;
    const isPositive90 = turns === 1;
    const is180 = Math.abs(turns) === 2;
    
    if (is180) suffix = '2';
    
    let resultRotation = face;
    
    // 根据面和角度判断后缀
    switch (face) {
      case 'R':
        if (isNegative90) suffix = '';
        else if (isPositive90) suffix = "'";
        break;
      case 'L':
        if (isPositive90) suffix = '';
        else if (isNegative90) suffix = "'";
        break;
      case 'U':
        if (isNegative90) suffix = '';
        else if (isPositive90) suffix = "'";
        break;
      case 'D':
        if (isPositive90) suffix = '';
        else if (isNegative90) suffix = "'";
        break;
      case 'F':
        if (isNegative90) suffix = '';
        else if (isPositive90) suffix = "'";
        break;
      case 'B':
        if (isPositive90) suffix = '';
        else if (isNegative90) suffix = "'";
        break;
      case 'M': // Follows L
        if (isPositive90) suffix = '';
        else if (isNegative90) suffix = "'";
        break;
      case 'E': // Follows D
        if (isPositive90) suffix = '';
        else if (isNegative90) suffix = "'";
        break;
      case 'S': // Follows F
        if (isNegative90) suffix = '';
        else if (isPositive90) suffix = "'";
        break;
    }
    
    return (face + suffix) as Rotation;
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
    this.dragState.isLocked = false;
    this.dragState.rotationAxis = null;
    this.dragState.rotationGroup = null;
    this.dragState.moveAxis = null;
    this.dragState.currentAngle = 0;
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
