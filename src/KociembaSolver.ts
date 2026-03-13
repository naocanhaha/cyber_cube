// Kociemba两阶段算法求解器
// cubejs 库封装

import Cube from 'cubejs';
import { Rotation } from './RubiksCube';

let solverInitialized = false;

// 初始化求解器（需要较长时间，约4-5秒）
export async function initKociembaSolver(): Promise<void> {
  return new Promise((resolve) => {
    if (solverInitialized) {
      resolve();
      return;
    }
    
    try {
      // Cube.initSolver() 需要约4-5秒
      Cube.initSolver();
      solverInitialized = true;
      console.log('Kociemba solver initialized');
      resolve();
    } catch (e) {
      console.error('Failed to initialize solver:', e);
      resolve();
    }
  });
}

// 检查求解器是否已初始化
export function isSolverInitialized(): boolean {
  return solverInitialized;
}

// 解析解法字符串为旋转数组
export function parseSolution(solution: string): Rotation[] {
  const rotations: Rotation[] = [];
  const moves = solution.trim().split(/\s+/);
  
  for (const move of moves) {
    if (!move) continue;
    
    // 处理 U, U', U2 等格式
    if (move.length === 1) {
      if (['U', 'D', 'F', 'B', 'R', 'L'].includes(move)) {
        rotations.push(move as Rotation);
      }
    } else if (move.length === 2) {
      if (move[1] === "'" || move[1] === '2') {
        rotations.push(move as Rotation);
      }
    }
  }
  
  return rotations;
}

// 格式化解法显示
export function formatSolution(solution: string): string {
  return solution.trim().split(/\s+/).join(' ');
}
