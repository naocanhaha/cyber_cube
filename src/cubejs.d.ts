declare module 'cubejs' {
  interface CubeInstance {
    // 应用算法
    move(algorithm: string): void;
    
    // 随机打乱
    randomize(): void;
    
    // 求解（返回解法字符串）
    solve(): string;
    
    // 检查是否已还原
    isSolved(): boolean;
    
    // 克隆
    clone(): CubeInstance;
  }
  
  interface CubeConstructor {
    new (): CubeInstance;
    (): CubeInstance;
    
    // 静态方法：创建随机魔方
    random(): CubeInstance;
    
    // 静态方法：初始化求解器
    initSolver(): void;
    
    // 静态方法：从字符串创建魔方
    fromString(state: string): CubeInstance;
  }
  
  const Cube: CubeConstructor;
  export default Cube;
}
