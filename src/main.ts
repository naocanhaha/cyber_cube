import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RubiksCube, Rotation } from './RubiksCube';
import { 
  initKociembaSolver, 
  isSolverInitialized, 
  parseSolution,
  formatSolution
} from './KociembaSolver';

export function initApp(): void {
  const app = document.getElementById('app');

  if (!app) {
    console.error('App element not found');
    return;
  }

  // 赛博朋克UI设计
  app.innerHTML = `
    <div class="app-container">
      <!-- 主内容 -->
      <div class="main-content">
        <!-- 左侧控制面板 -->
        <aside class="control-panel">
          <!-- 标题区域 -->
          <header class="panel-header">
            <div class="logo-wrapper">
              <div class="logo-icon">
                <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5">
                  <rect x="4" y="4" width="10" height="10" rx="1"/>
                  <rect x="18" y="4" width="10" height="10" rx="1"/>
                  <rect x="4" y="18" width="10" height="10" rx="1"/>
                  <rect x="18" y="18" width="10" height="10" rx="1"/>
                </svg>
              </div>
              <div class="logo-text">
                <span class="logo-main">赛博魔方</span>
              </div>
            </div>
          </header>

          <!-- 主操作区 -->
          <section class="panel-section">
            <div class="section-header">
              <span class="section-icon">◆</span>
              <span class="section-title">系统指令</span>
              <span class="section-line"></span>
            </div>
            <div class="action-grid">
              <button id="scrambleBtn" class="action-btn scramble">
                <span class="btn-glow"></span>
                <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>
                </svg>
                <span class="btn-text">打乱</span>
                <span class="btn-key">[SPACE]</span>
              </button>
              <button id="solveBtn" class="action-btn solve">
                <span class="btn-glow"></span>
                <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                  <path d="M3 3v5h5"/>
                </svg>
                <span class="btn-text">逆向</span>
                <span class="btn-key">[R]</span>
              </button>
              <button id="resetBtn" class="action-btn reset">
                <span class="btn-glow"></span>
                <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                  <path d="M3 3v5h5"/>
                </svg>
                <span class="btn-text">重置</span>
                <span class="btn-key">[ESC]</span>
              </button>
              <button id="advancedSolveBtn" class="action-btn advanced">
                <span class="btn-glow"></span>
                <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10"/>
                  <path d="M12 16v-4M12 8h.01"/>
                </svg>
                <span class="btn-text">求解</span>
                <span class="btn-key">[A]</span>
              </button>
            </div>
          </section>

          <!-- 单步执行面板 -->
          <div id="stepExecutePanel" class="solution-panel" style="display: none;">
            <div class="solution-header">
              <span class="solution-icon">◈</span>
              <span id="stepPanelTitle" class="solution-title">还原步骤</span>
              <span id="stepProgress" class="solution-badge">0/0</span>
            </div>
            <div id="stepSolutionText" class="solution-text"></div>
            <div id="currentStepHighlight" class="current-step"></div>
            <div class="solution-actions">
              <button id="prevStepBtn" class="btn-step" disabled>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="15 18 9 12 15 6"/>
                </svg>
                上一步
              </button>
              <button id="nextStepBtn" class="btn-execute">
                <span class="btn-glow"></span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
                下一步
              </button>
              <button id="autoExecuteBtn" class="btn-auto">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polygon points="5 3 19 12 5 21 5 3"/>
                </svg>
                自动
              </button>
              <button id="cancelStepBtn" class="btn-cancel-small">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          </div>

          <!-- 旋转控制 -->
          <section class="panel-section">
            <div class="section-header">
              <span class="section-icon">◆</span>
              <span class="section-title">面旋转控制</span>
              <span class="section-line"></span>
            </div>
            <div class="rotation-grid">
              <div class="rotation-group">
                <span class="group-label">〈 上/下 〉</span>
                <div class="rotation-buttons">
                  <button class="rotation-btn" data-rotation="U">
                    <span class="rotation-face">U</span>
                    <span class="rotation-key">U</span>
                  </button>
                  <button class="rotation-btn prime" data-rotation="U'">
                    <span class="rotation-face">U'</span>
                    <span class="rotation-key">I</span>
                  </button>
                  <button class="rotation-btn" data-rotation="D">
                    <span class="rotation-face">D</span>
                    <span class="rotation-key">D</span>
                  </button>
                  <button class="rotation-btn prime" data-rotation="D'">
                    <span class="rotation-face">D'</span>
                    <span class="rotation-key">S</span>
                  </button>
                </div>
              </div>
              <div class="rotation-group">
                <span class="group-label">〈 前/后 〉</span>
                <div class="rotation-buttons">
                  <button class="rotation-btn" data-rotation="F">
                    <span class="rotation-face">F</span>
                    <span class="rotation-key">F</span>
                  </button>
                  <button class="rotation-btn prime" data-rotation="F'">
                    <span class="rotation-face">F'</span>
                    <span class="rotation-key">G</span>
                  </button>
                  <button class="rotation-btn" data-rotation="B">
                    <span class="rotation-face">B</span>
                    <span class="rotation-key">B</span>
                  </button>
                  <button class="rotation-btn prime" data-rotation="B'">
                    <span class="rotation-face">B'</span>
                    <span class="rotation-key">N</span>
                  </button>
                </div>
              </div>
              <div class="rotation-group">
                <span class="group-label">〈 左/右 〉</span>
                <div class="rotation-buttons">
                  <button class="rotation-btn" data-rotation="L">
                    <span class="rotation-face">L</span>
                    <span class="rotation-key">L</span>
                  </button>
                  <button class="rotation-btn prime" data-rotation="L'">
                    <span class="rotation-face">L'</span>
                    <span class="rotation-key">K</span>
                  </button>
                  <button class="rotation-btn" data-rotation="R">
                    <span class="rotation-face">R</span>
                    <span class="rotation-key">R</span>
                  </button>
                  <button class="rotation-btn prime" data-rotation="R'">
                    <span class="rotation-face">R'</span>
                    <span class="rotation-key">T</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          <!-- 操作历史 -->
          <section class="panel-section history-section">
            <div class="section-header">
              <span class="section-icon">◆</span>
              <span class="section-title">操作日志</span>
              <span id="historyCount" class="history-count">0</span>
              <span class="section-line"></span>
            </div>
            <div id="historyList" class="history-list">
              <span class="empty-hint">〉 等待输入...</span>
            </div>
            <button id="clearHistoryBtn" class="btn-clear">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
              清空日志
            </button>
          </section>
        </aside>

        <!-- 右侧3D画布 -->
        <main class="canvas-area">
          <!-- 浮动按钮组 -->
          <div class="floating-btns-container">
            <button id="inputStateBtn" class="floating-input-btn">
              <div class="floating-btn-bg"></div>
              <svg class="floating-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="3" y="3" width="7" height="7" rx="1"/>
                <rect x="14" y="3" width="7" height="7" rx="1"/>
                <rect x="14" y="14" width="7" height="7" rx="1"/>
                <rect x="3" y="14" width="7" height="7" rx="1"/>
              </svg>
              <span class="floating-btn-text">输入状态</span>
              <span class="floating-btn-key">[I]</span>
            </button>
            
            <button id="colorSettingsBtn" class="floating-color-btn">
              <div class="floating-btn-bg"></div>
              <svg class="floating-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"/>
                <path d="M12 2a10 10 0 0 1 0 20"/>
                <path d="M12 2a10 10 0 0 0 0 20"/>
                <path d="M2 12h20"/>
              </svg>
              <span class="floating-btn-text">显示颜色</span>
              <span class="floating-btn-key">[C]</span>
            </button>
          </div>
          
          <div id="canvasContainer" class="canvas-wrapper"></div>
          
          <!-- 状态栏 -->
          <div class="status-bar">
            <div class="status-indicator">
              <span class="status-dot"></span>
            </div>
            <span id="statusText">系统就绪</span>
            <div id="stepCounter" class="step-counter"></div>
          </div>

          <!-- 键盘提示 -->
          <div class="keyboard-hint">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="2" y="4" width="20" height="16" rx="2" ry="2"/>
              <path d="M6 8h.001M10 8h.001M14 8h.001M18 8h.001M8 12h.001M12 12h.001M16 12h.001M8 16h8"/>
            </svg>
            <span>键盘控制: U/I/D/S/F/G/B/N/R/T/L/K</span>
          </div>
          
          <!-- 方向指示器 -->
          <div id="directionIndicator" class="direction-indicator" style="display: none;">
            <div class="direction-ring">
              <div class="direction-sector" data-sector="0">
                <span class="sector-label"></span>
              </div>
              <div class="direction-sector" data-sector="1">
                <span class="sector-label"></span>
              </div>
              <div class="direction-sector" data-sector="2">
                <span class="sector-label"></span>
              </div>
              <div class="direction-sector" data-sector="3">
                <span class="sector-label"></span>
              </div>
            </div>
          </div>
        </main>
      </div>

      <!-- 庆祝弹窗 -->
      <div id="celebrationModal" class="modal-overlay" style="display: none;">
        <div class="modal-content">
          <div class="modal-border"></div>
          <div class="modal-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
              <polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
          </div>
          <h2 class="modal-title">任务完成</h2>
          <p class="modal-text">魔方已成功还原</p>
          <button id="closeCelebrationBtn" class="modal-btn">
            继续游戏
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="5" y1="12" x2="19" y2="12"/>
              <polyline points="12 5 19 12 12 19"/>
            </svg>
          </button>
        </div>
      </div>

      <!-- 输入魔方状态弹窗 -->
      <div id="inputStateModal" class="modal-overlay" style="display: none;">
        <div class="input-modal-content">
          <div class="input-modal-header">
            <h2 class="modal-title">输入魔方状态</h2>
            <button id="closeInputModalBtn" class="btn-close-modal">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
          
          <div class="input-modal-body">
            <!-- 魔方展开图 -->
            <div class="cube-net">
              <!-- 上面 U -->
              <div class="cube-face" data-face="U">
                <div class="face-label">U (上)</div>
                <div class="face-grid">
                  <div class="face-cell" data-face="U" data-index="0"></div>
                  <div class="face-cell" data-face="U" data-index="1"></div>
                  <div class="face-cell" data-face="U" data-index="2"></div>
                  <div class="face-cell" data-face="U" data-index="3"></div>
                  <div class="face-cell center-cell" data-face="U" data-index="4"></div>
                  <div class="face-cell" data-face="U" data-index="5"></div>
                  <div class="face-cell" data-face="U" data-index="6"></div>
                  <div class="face-cell" data-face="U" data-index="7"></div>
                  <div class="face-cell" data-face="U" data-index="8"></div>
                </div>
              </div>
              
              <!-- 左面 L -->
              <div class="cube-face" data-face="L">
                <div class="face-label">L (左)</div>
                <div class="face-grid">
                  <div class="face-cell" data-face="L" data-index="0"></div>
                  <div class="face-cell" data-face="L" data-index="1"></div>
                  <div class="face-cell" data-face="L" data-index="2"></div>
                  <div class="face-cell" data-face="L" data-index="3"></div>
                  <div class="face-cell center-cell" data-face="L" data-index="4"></div>
                  <div class="face-cell" data-face="L" data-index="5"></div>
                  <div class="face-cell" data-face="L" data-index="6"></div>
                  <div class="face-cell" data-face="L" data-index="7"></div>
                  <div class="face-cell" data-face="L" data-index="8"></div>
                </div>
              </div>
              
              <!-- 前面 F -->
              <div class="cube-face" data-face="F">
                <div class="face-label">F (前)</div>
                <div class="face-grid">
                  <div class="face-cell" data-face="F" data-index="0"></div>
                  <div class="face-cell" data-face="F" data-index="1"></div>
                  <div class="face-cell" data-face="F" data-index="2"></div>
                  <div class="face-cell" data-face="F" data-index="3"></div>
                  <div class="face-cell center-cell" data-face="F" data-index="4"></div>
                  <div class="face-cell" data-face="F" data-index="5"></div>
                  <div class="face-cell" data-face="F" data-index="6"></div>
                  <div class="face-cell" data-face="F" data-index="7"></div>
                  <div class="face-cell" data-face="F" data-index="8"></div>
                </div>
              </div>
              
              <!-- 右面 R -->
              <div class="cube-face" data-face="R">
                <div class="face-label">R (右)</div>
                <div class="face-grid">
                  <div class="face-cell" data-face="R" data-index="0"></div>
                  <div class="face-cell" data-face="R" data-index="1"></div>
                  <div class="face-cell" data-face="R" data-index="2"></div>
                  <div class="face-cell" data-face="R" data-index="3"></div>
                  <div class="face-cell center-cell" data-face="R" data-index="4"></div>
                  <div class="face-cell" data-face="R" data-index="5"></div>
                  <div class="face-cell" data-face="R" data-index="6"></div>
                  <div class="face-cell" data-face="R" data-index="7"></div>
                  <div class="face-cell" data-face="R" data-index="8"></div>
                </div>
              </div>
              
              <!-- 后面 B -->
              <div class="cube-face" data-face="B">
                <div class="face-label">B (后)</div>
                <div class="face-grid">
                  <div class="face-cell" data-face="B" data-index="0"></div>
                  <div class="face-cell" data-face="B" data-index="1"></div>
                  <div class="face-cell" data-face="B" data-index="2"></div>
                  <div class="face-cell" data-face="B" data-index="3"></div>
                  <div class="face-cell center-cell" data-face="B" data-index="4"></div>
                  <div class="face-cell" data-face="B" data-index="5"></div>
                  <div class="face-cell" data-face="B" data-index="6"></div>
                  <div class="face-cell" data-face="B" data-index="7"></div>
                  <div class="face-cell" data-face="B" data-index="8"></div>
                </div>
              </div>
              
              <!-- 下面 D -->
              <div class="cube-face" data-face="D">
                <div class="face-label">D (下)</div>
                <div class="face-grid">
                  <div class="face-cell" data-face="D" data-index="0"></div>
                  <div class="face-cell" data-face="D" data-index="1"></div>
                  <div class="face-cell" data-face="D" data-index="2"></div>
                  <div class="face-cell" data-face="D" data-index="3"></div>
                  <div class="face-cell center-cell" data-face="D" data-index="4"></div>
                  <div class="face-cell" data-face="D" data-index="5"></div>
                  <div class="face-cell" data-face="D" data-index="6"></div>
                  <div class="face-cell" data-face="D" data-index="7"></div>
                  <div class="face-cell" data-face="D" data-index="8"></div>
                </div>
              </div>
            </div>
            
            <div class="input-hint">
              点击方块选择颜色
            </div>
          </div>
          
          <div class="input-modal-footer">
            <button id="resetInputBtn" class="btn-secondary">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                <path d="M3 3v5h5"/>
              </svg>
              重置为已还原
            </button>
            <button id="confirmInputBtn" class="btn-primary">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              确认应用
            </button>
          </div>
        </div>
        
        <!-- 颜色选择弹窗 -->
        <div id="colorPickerPopup" class="color-picker-popup" style="display: none;">
          <div class="color-popup-title">选择颜色</div>
          <div class="color-popup-grid">
            <button class="color-option" data-color="U" title="白色(上)">
              <span class="color-preview" style="background: #ffffff"></span>
              <span class="color-name">白</span>
            </button>
            <button class="color-option" data-color="D" title="黄色(下)">
              <span class="color-preview" style="background: #ffff00"></span>
              <span class="color-name">黄</span>
            </button>
            <button class="color-option" data-color="F" title="红色(前)">
              <span class="color-preview" style="background: #ff0000"></span>
              <span class="color-name">红</span>
            </button>
            <button class="color-option" data-color="B" title="橙色(后)">
              <span class="color-preview" style="background: #ff8c00"></span>
              <span class="color-name">橙</span>
            </button>
            <button class="color-option" data-color="R" title="蓝色(右)">
              <span class="color-preview" style="background: #0000ff"></span>
              <span class="color-name">蓝</span>
            </button>
            <button class="color-option" data-color="L" title="绿色(左)">
              <span class="color-preview" style="background: #00ff00"></span>
              <span class="color-name">绿</span>
            </button>
          </div>
        </div>
      </div>
      
      <!-- 颜色设置弹窗（独立弹窗） -->
      <div id="colorSettingsModal" class="modal-overlay" style="display: none;">
        <div class="color-settings-modal">
          <div class="input-modal-header">
            <h2 class="modal-title">显示颜色设置</h2>
            <button id="closeColorSettingsBtn" class="btn-close-modal">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
          
          <div class="color-settings-body">
            <div class="color-settings-hint">
              点击每个面设置显示颜色，适配您手中的魔方配色
            </div>
            
            <!-- 大型展开图 -->
            <div class="color-settings-net">
              <!-- 上面 U -->
              <div class="color-settings-face" data-face="U">
                <div class="color-face-label">U (上)</div>
                <div class="color-face-preview" id="colorPreviewU"></div>
                <div class="color-face-name" id="colorNameU">白色</div>
              </div>
              
              <!-- 左面 L -->
              <div class="color-settings-face" data-face="L">
                <div class="color-face-label">L (左)</div>
                <div class="color-face-preview" id="colorPreviewL"></div>
                <div class="color-face-name" id="colorNameL">绿色</div>
              </div>
              
              <!-- 前面 F -->
              <div class="color-settings-face" data-face="F">
                <div class="color-face-label">F (前)</div>
                <div class="color-face-preview" id="colorPreviewF"></div>
                <div class="color-face-name" id="colorNameF">红色</div>
              </div>
              
              <!-- 右面 R -->
              <div class="color-settings-face" data-face="R">
                <div class="color-face-label">R (右)</div>
                <div class="color-face-preview" id="colorPreviewR"></div>
                <div class="color-face-name" id="colorNameR">蓝色</div>
              </div>
              
              <!-- 后面 B -->
              <div class="color-settings-face" data-face="B">
                <div class="color-face-label">B (后)</div>
                <div class="color-face-preview" id="colorPreviewB"></div>
                <div class="color-face-name" id="colorNameB">橙色</div>
              </div>
              
              <!-- 下面 D -->
              <div class="color-settings-face" data-face="D">
                <div class="color-face-label">D (下)</div>
                <div class="color-face-preview" id="colorPreviewD"></div>
                <div class="color-face-name" id="colorNameD">黄色</div>
              </div>
            </div>
          </div>
          
          <!-- 颜色选择弹窗（点击面时弹出） -->
          <div id="faceColorPicker" class="face-color-picker" style="display: none;">
            <div class="picker-title">选择颜色</div>
            <div class="picker-colors">
              <button class="picker-color" data-color="#ffffff" data-name="白色" style="background: #ffffff"></button>
              <button class="picker-color" data-color="#ffff00" data-name="黄色" style="background: #ffff00"></button>
              <button class="picker-color" data-color="#ff0000" data-name="红色" style="background: #ff0000"></button>
              <button class="picker-color" data-color="#ff8c00" data-name="橙色" style="background: #ff8c00"></button>
              <button class="picker-color" data-color="#0000ff" data-name="蓝色" style="background: #0000ff"></button>
              <button class="picker-color" data-color="#00ff00" data-name="绿色" style="background: #00ff00"></button>
              <button class="picker-color" data-color="#000000" data-name="黑色" style="background: #000000; border: 1px solid #333"></button>
              <button class="picker-color" data-color="#ff69b4" data-name="粉色" style="background: #ff69b4"></button>
              <button class="picker-color" data-color="#800080" data-name="紫色" style="background: #800080"></button>
              <button class="picker-color" data-color="#00ffff" data-name="青色" style="background: #00ffff"></button>
              <button class="picker-color" data-color="#ffd700" data-name="金色" style="background: #ffd700"></button>
              <button class="picker-color" data-color="#808080" data-name="灰色" style="background: #808080"></button>
            </div>
          </div>
          
          <div class="input-modal-footer">
            <button id="resetColorsBtn" class="btn-secondary">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                <path d="M3 3v5h5"/>
              </svg>
              恢复默认
            </button>
            <button id="applyColorsBtn" class="btn-primary">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              应用颜色
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  // 初始化3D场景
  initScene();
}

let rubiksCube: RubiksCube;
let isSolving = false;
let pendingSolution: Rotation[] | null = null;
let currentStepIndex = 0;
let stepMode = false;
let isAutoExecuting = false;
let orbitControls: OrbitControls | null = null;
let mainCamera: THREE.PerspectiveCamera | null = null;
let canvasContainer: HTMLElement | null = null;
let selectedInputColor: string = 'U';
let inputCubeState: { [face: string]: string[] } = {};

// 显示颜色设置
let displayColors: Record<string, { color: string; name: string }> = {
  'U': { color: '#ffffff', name: '白色' },
  'D': { color: '#ffff00', name: '黄色' },
  'F': { color: '#ff0000', name: '红色' },
  'B': { color: '#ff8c00', name: '橙色' },
  'R': { color: '#0000ff', name: '蓝色' },
  'L': { color: '#00ff00', name: '绿色' },
};
let currentColoringFace: string | null = null;

function initScene(): void {
  const container = document.getElementById('canvasContainer');
  if (!container) return;
  
  canvasContainer = container;

  // 创建场景
  const scene = new THREE.Scene();
  // 赛博朋克深紫/深蓝背景
  scene.background = new THREE.Color(0x1a0b2e);
  // 调整雾化颜色和浓度，增加层次感
  scene.fog = new THREE.FogExp2(0x1a0b2e, 0.02);

  // 添加赛博朋克风格的星空/粒子背景
  // 第一层：明亮的白色星星
  const starGeometry = new THREE.BufferGeometry();
  const starMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.15, // 增大尺寸
    transparent: true,
    opacity: 0.9,
    sizeAttenuation: true
  });

  // 第二层：霓虹粉/紫色粒子
  const neonGeometry = new THREE.BufferGeometry();
  const neonMaterial = new THREE.PointsMaterial({
    color: 0xff00ff,
    size: 0.2,
    transparent: true,
    opacity: 0.6,
    sizeAttenuation: true
  });
  
  // 第三层：霓虹青色粒子
  const cyanGeometry = new THREE.BufferGeometry();
  const cyanMaterial = new THREE.PointsMaterial({
    color: 0x00ffff,
    size: 0.2,
    transparent: true,
    opacity: 0.6,
    sizeAttenuation: true
  });

  const starCount = 1500;
  const neonCount = 800;
  const cyanCount = 800;
  
  const starPositions = new Float32Array(starCount * 3);
  const neonPositions = new Float32Array(neonCount * 3);
  const cyanPositions = new Float32Array(cyanCount * 3);
  
  // 生成随机位置的辅助函数
  const generatePositions = (count: number, positions: Float32Array, spread: number) => {
    for(let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * spread;
      const y = (Math.random() - 0.5) * spread;
      const z = (Math.random() - 0.5) * spread;
      
      // 确保不在魔方附近
      if(Math.abs(x) < 8 && Math.abs(y) < 8 && Math.abs(z) < 8) {
        i--;
        continue;
      }
      
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
    }
  };
  
  generatePositions(starCount, starPositions, 80);
  generatePositions(neonCount, neonPositions, 70);
  generatePositions(cyanCount, cyanPositions, 70);
  
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  neonGeometry.setAttribute('position', new THREE.BufferAttribute(neonPositions, 3));
  cyanGeometry.setAttribute('position', new THREE.BufferAttribute(cyanPositions, 3));
  
  const stars = new THREE.Points(starGeometry, starMaterial);
  const neonStars = new THREE.Points(neonGeometry, neonMaterial);
  const cyanStars = new THREE.Points(cyanGeometry, cyanMaterial);
  
  scene.add(stars);
  scene.add(neonStars);
  scene.add(cyanStars);
  
  // 添加网格地面，增强空间感
  const gridHelper = new THREE.GridHelper(60, 60, 0xff00ff, 0x2b1055);
  gridHelper.position.y = -10;
  scene.add(gridHelper);

  // 创建相机
  const camera = new THREE.PerspectiveCamera(
    45,
    container.clientWidth / container.clientHeight,
    0.1,
    1000
  );
  camera.position.set(5, 5, 5);
  camera.lookAt(0, 0, 0);
  mainCamera = camera;

  // 创建渲染器
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);

  // 添加轨道控制
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.enablePan = false;
  controls.minDistance = 5;
  controls.maxDistance = 15;
  orbitControls = controls;

  // 添加光源
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
  scene.add(ambientLight);

  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
  directionalLight.position.set(10, 20, 10);
  directionalLight.castShadow = true;
  scene.add(directionalLight);

  const directionalLight2 = new THREE.DirectionalLight(0xffffff, 0.4);
  directionalLight2.position.set(-10, -10, -10);
  scene.add(directionalLight2);

  // 创建魔方
  rubiksCube = new RubiksCube(scene);
  
  // 设置魔方旋转回调
  rubiksCube.setOnRotateCallback((rotation: Rotation) => {
    updateHistoryDisplay();
    checkAndCelebrate();
  });
  
  // 设置方向变化回调
  rubiksCube.setOnDirectionChangeCallback((directions, currentIndex, clickX, clickY) => {
    const indicator = document.getElementById('directionIndicator');
    if (!indicator) return;
    
    if (directions.length === 0) {
      indicator.style.display = 'none';
      return;
    }
    
    indicator.style.display = 'block';
    
    // 设置指示器位置为点击位置
    indicator.style.left = clickX + 'px';
    indicator.style.top = clickY + 'px';
    indicator.style.transform = 'translate(-50%, -50%)';
    
    // 更新每个扇区
    const sectors = indicator.querySelectorAll('.direction-sector');
    sectors.forEach((sector, index) => {
      const label = sector.querySelector('.sector-label');
      if (index < directions.length) {
        sector.classList.remove('disabled');
        if (label) label.textContent = directions[index].label;
        if (index === currentIndex) {
          sector.classList.add('active');
        } else {
          sector.classList.remove('active');
        }
      } else {
        sector.classList.add('disabled');
        if (label) label.textContent = '';
        sector.classList.remove('active');
      }
    });
    
    // 定位指示器到鼠标位置
    if (currentIndex >= 0) {
      indicator.classList.add('has-selection');
    } else {
      indicator.classList.remove('has-selection');
    }
  });

  // 初始化Kociemba求解器（异步）
  initKociembaSolver().then(() => {
    updateStatus('求解器就绪');
    const btn = document.getElementById('advancedSolveBtn');
    if (btn) btn.classList.remove('btn-disabled');
  });
  
  // 鼠标交互变量
  let isDraggingCube = false;
  
  // 鼠标坐标转换
  const getMousePosition = (event: MouseEvent): THREE.Vector2 => {
    const rect = container.getBoundingClientRect();
    return new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
  };

  // 鼠标按下
  const onMouseDown = (event: MouseEvent) => {
    if (isSolving) return;
    
    const mouse = getMousePosition(event);
    
    // 检测是否点击在魔方上
    if (mainCamera && rubiksCube) {
      const started = rubiksCube.startDrag(mouse, mainCamera, event.clientX, event.clientY);
      if (started) {
        isDraggingCube = true;
        // 禁用轨道控制
        if (orbitControls) {
          orbitControls.enabled = false;
        }
        event.stopPropagation();
        event.preventDefault();
      }
    }
  };

  // 鼠标移动 - 实时预览
  const onMouseMove = (event: MouseEvent) => {
    if (!isDraggingCube || !mainCamera) return;
    if (isSolving) return;
    
    rubiksCube.handleDragMove(event.clientX, event.clientY, mainCamera);
  };

  // 鼠标抬起 - 执行旋转
  const onMouseUp = async () => {
    if (!isDraggingCube) return;
    
    isDraggingCube = false;
    
    // 结束拖拽并执行旋转
    if (rubiksCube) {
      const rotation = await rubiksCube.endDrag();
      if (rotation) {
        updateHistoryDisplay();
        checkAndCelebrate();
      }
    }
    
    // 重新启用轨道控制
    if (orbitControls) {
      orbitControls.enabled = true;
    }
  };

  // 绑定鼠标事件到 canvas 元素
  const canvas = renderer.domElement;
  canvas.addEventListener('mousedown', onMouseDown, { capture: true });
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('mouseleave', onMouseUp);

  // 动画循环
  function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  // 响应窗口大小变化
  window.addEventListener('resize', () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });

  // 绑定事件
  bindEvents();
}

function bindEvents(): void {
  // 打乱按钮
  document.getElementById('scrambleBtn')?.addEventListener('click', async () => {
    if (isSolving) return;
    hideAdvancedPanel();
    updateStatus('正在打乱...');
    await rubiksCube.scramble(20);
    updateStatus('打乱完成');
    updateHistoryDisplay();
  });

  // 逆向还原按钮
  document.getElementById('solveBtn')?.addEventListener('click', async () => {
    if (isSolving) return;
    hideStepPanel();
    
    if (rubiksCube.isSolved()) {
      updateStatus('魔方已还原!');
      rubiksCube.clearHistory();
      updateHistoryDisplay();
      return;
    }
    
    const history = rubiksCube.getHistory();
    if (history.length === 0) {
      updateStatus('无操作历史');
      return;
    }
    
    const solution = rubiksCube.getReverseSolution();
    
    if (solution.length > 0) {
      pendingSolution = solution;
      currentStepIndex = 0;
      showStepPanel('逆向还原', solution);
      updateStatus(`逆向还原 - 共${solution.length}步`);
    } else {
      updateStatus('无操作');
    }
  });

  // 重置按钮
  document.getElementById('resetBtn')?.addEventListener('click', () => {
    if (isSolving) return;
    hideStepPanel();
    rubiksCube.reset();
    // 重新应用显示颜色（因为 reset 会重置颜色）
    rubiksCube.setDisplayColors(displayColors);
    updateStatus('已重置');
    clearStepCounter();
    updateHistoryDisplay();
  });

  // 高级还原按钮
  document.getElementById('advancedSolveBtn')?.addEventListener('click', async () => {
    if (isSolving) return;
    
    if (rubiksCube.isSolved()) {
      updateStatus('魔方已还原!');
      hideStepPanel();
      rubiksCube.clearHistory();
      updateHistoryDisplay();
      return;
    }
    
    if (!isSolverInitialized()) {
      updateStatus('初始化求解器...');
      await initKociembaSolver();
    }
    
    updateStatus('计算最优解...');
    
    const solutionStr = rubiksCube.getKociembaSolution();
    
    if (solutionStr === '') {
      updateStatus('魔方已还原!');
      hideStepPanel();
      rubiksCube.clearHistory();
      updateHistoryDisplay();
      return;
    }
    
    if (solutionStr) {
      pendingSolution = parseSolution(solutionStr);
      currentStepIndex = 0;
      showStepPanel('Kociemba求解', pendingSolution);
      updateStatus(`找到解法 - 共${pendingSolution.length}步`);
    } else {
      updateStatus('求解失败');
    }
  });

  // 上一步按钮
  document.getElementById('prevStepBtn')?.addEventListener('click', async () => {
    if (!pendingSolution || currentStepIndex <= 0 || isSolving) return;
    
    isSolving = true;
    currentStepIndex--;
    
    // 执行逆操作
    const step = pendingSolution[currentStepIndex];
    const inverse = getInverseRotation(step);
    await rubiksCube.rotate(inverse, true, false);
    
    updateStepPanelUI();
    updateHistoryDisplay();
    updateStatus(`已回退到第 ${currentStepIndex} 步`);
    
    isSolving = false;
  });

  // 下一步按钮
  document.getElementById('nextStepBtn')?.addEventListener('click', async () => {
    if (!pendingSolution || currentStepIndex >= pendingSolution.length || isSolving) return;
    
    isSolving = true;
    const step = pendingSolution[currentStepIndex];
    await rubiksCube.rotate(step, true, false);
    currentStepIndex++;
    
    updateStepPanelUI();
    updateHistoryDisplay();
    
    if (currentStepIndex >= pendingSolution.length) {
      updateStatus('还原完成!');
      rubiksCube.clearHistory();
      updateHistoryDisplay();
      checkAndCelebrate();
    } else {
      updateStatus(`执行第 ${currentStepIndex}/${pendingSolution.length} 步: ${step}`);
    }
    
    isSolving = false;
  });

  // 自动执行按钮
  document.getElementById('autoExecuteBtn')?.addEventListener('click', async () => {
    if (!pendingSolution || currentStepIndex >= pendingSolution.length || isSolving || isAutoExecuting) return;
    
    isAutoExecuting = true;
    isSolving = true;
    
    while (currentStepIndex < pendingSolution.length && isAutoExecuting) {
      const step = pendingSolution[currentStepIndex];
      await rubiksCube.rotate(step, true, false);
      currentStepIndex++;
      updateStepPanelUI();
      updateHistoryDisplay();
      updateStatus(`执行第 ${currentStepIndex}/${pendingSolution.length} 步: ${step}`);
      await delay(200);
    }
    
    if (currentStepIndex >= pendingSolution.length) {
      updateStatus('还原完成!');
      rubiksCube.clearHistory();
      updateHistoryDisplay();
      checkAndCelebrate();
    }
    
    isAutoExecuting = false;
    isSolving = false;
  });

  // 取消按钮
  document.getElementById('cancelStepBtn')?.addEventListener('click', () => {
    isAutoExecuting = false;
    hideStepPanel();
    pendingSolution = null;
    currentStepIndex = 0;
    updateStatus('已取消');
  });

  // 清空历史按钮
  document.getElementById('clearHistoryBtn')?.addEventListener('click', () => {
    rubiksCube.clearHistory();
    updateHistoryDisplay();
    updateStatus('日志已清空');
  });

  // 旋转按钮
  document.querySelectorAll('[data-rotation]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      if (isSolving) return;
      hideAdvancedPanel();
      const rotation = (e.currentTarget as HTMLElement).dataset.rotation as Rotation;
      await rubiksCube.rotate(rotation, true, true);
      updateHistoryDisplay();
      checkAndCelebrate();
    });
  });

  // 键盘控制
  document.addEventListener('keydown', async (e) => {
    if (isSolving) return;
    
    // 快捷键：I 打开输入状态，C 打开颜色设置
    if (e.key.toLowerCase() === 'i') {
      initInputCubeState();
      showInputModal();
      return;
    }
    if (e.key.toLowerCase() === 'c') {
      showColorSettingsModal();
      return;
    }
    
    const keyMap: { [key: string]: Rotation } = {
      'u': 'U', 'i': "U'",
      'd': 'D', 's': "D'",
      'f': 'F', 'g': "F'",
      'b': 'B', 'n': "B'",
      'r': 'R', 't': "R'",
      'l': 'L', 'k': "L'",
    };

    const rotation = keyMap[e.key.toLowerCase()];
    if (rotation) {
      hideAdvancedPanel();
      await rubiksCube.rotate(rotation, true, true);
      updateHistoryDisplay();
      checkAndCelebrate();
    }
  });
  
  // 庆祝弹窗关闭按钮
  document.getElementById('closeCelebrationBtn')?.addEventListener('click', () => {
    hideCelebration();
  });
  
  // ===== 输入魔方状态功能 =====
  
  // 输入状态按钮
  document.getElementById('inputStateBtn')?.addEventListener('click', () => {
    if (isSolving) return;
    // 从魔方当前状态同步到 inputCubeState
    syncInputStateFromCube();
    showInputModal();
  });
  
  // 关闭输入弹窗
  document.getElementById('closeInputModalBtn')?.addEventListener('click', () => {
    hideInputModal();
  });
  
  // 方块点击 - 显示颜色选择弹窗（中心块不可编辑）
  let currentEditingCell: HTMLElement | null = null;
  
  document.querySelectorAll('.face-cell').forEach(cell => {
    cell.addEventListener('click', (e) => {
      // 跳过中心块（索引为4）
      const index = parseInt((cell as HTMLElement).dataset.index || '0');
      if (index === 4) return;
      
      e.stopPropagation();
      currentEditingCell = cell as HTMLElement;
      showColorPicker(e as MouseEvent);
    });
  });
  document.querySelectorAll('.color-option').forEach(option => {
    option.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentEditingCell) {
        const color = (option as HTMLElement).dataset.color || 'U';
        const face = currentEditingCell.dataset.face || '';
        const index = parseInt(currentEditingCell.dataset.index || '0');
        
        // 确保 inputCubeState[face] 存在
        if (!inputCubeState[face]) {
          inputCubeState[face] = ['U', 'U', 'U', 'U', 'U', 'U', 'U', 'U', 'U'];
        }
        
        inputCubeState[face][index] = color;
        updateInputCellColor(currentEditingCell, color);
        hideColorPicker();
        currentEditingCell = null;
      }
    });
  });
  
  // 点击其他地方关闭颜色选择弹窗
  document.addEventListener('click', (e) => {
    const popup = document.getElementById('colorPickerPopup');
    if (popup && popup.style.display !== 'none') {
      const target = e.target as HTMLElement;
      if (!popup.contains(target) && !target.classList.contains('face-cell')) {
        hideColorPicker();
      }
    }
  });
  
  // 重置输入
  document.getElementById('resetInputBtn')?.addEventListener('click', () => {
    initInputCubeState();
    renderInputCubeState();
  });
  
  // 确认输入
  document.getElementById('confirmInputBtn')?.addEventListener('click', () => {
    applyInputCubeState();
    hideInputModal();
    updateStatus('已应用新状态');
    updateHistoryDisplay();
  });
  
  // 点击弹窗背景关闭
  document.getElementById('inputStateModal')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      hideInputModal();
    }
  });
  
  // ===== 颜色设置功能 =====
  
  // 颜色设置按钮
  document.getElementById('colorSettingsBtn')?.addEventListener('click', () => {
    showColorSettingsModal();
  });
  
  // 关闭颜色设置弹窗
  document.getElementById('closeColorSettingsBtn')?.addEventListener('click', () => {
    hideFaceColorPicker();
    hideColorSettingsModal();
  });
  
  // 面颜色选择 - 点击面弹出颜色选择器
  document.querySelectorAll('.color-settings-face').forEach(face => {
    face.addEventListener('click', (e) => {
      e.stopPropagation();
      // 移除其他面的选中状态
      document.querySelectorAll('.color-settings-face').forEach(f => f.classList.remove('selected'));
      face.classList.add('selected');
      currentColoringFace = (face as HTMLElement).dataset.face || '';
      
      // 弹出颜色选择器
      showFaceColorPicker(face as HTMLElement);
    });
  });
  
  // 颜色选择器中的颜色点击
  document.querySelectorAll('.picker-color').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const color = (btn as HTMLElement).dataset.color || '#ffffff';
      const name = (btn as HTMLElement).dataset.name || '白色';
      
      if (currentColoringFace) {
        displayColors[currentColoringFace] = { color, name };
        renderColorSettings();
        hideFaceColorPicker();
      }
    });
  });
  
  // 点击其他地方关闭颜色选择器
  document.addEventListener('click', (e) => {
    const picker = document.getElementById('faceColorPicker');
    if (picker && !picker.contains(e.target as Node)) {
      hideFaceColorPicker();
    }
  });
  
  // 恢复默认颜色
  document.getElementById('resetColorsBtn')?.addEventListener('click', () => {
    displayColors = {
      'U': { color: '#ffffff', name: '白色' },
      'D': { color: '#ffff00', name: '黄色' },
      'F': { color: '#ff0000', name: '红色' },
      'B': { color: '#ff8c00', name: '橙色' },
      'R': { color: '#0000ff', name: '蓝色' },
      'L': { color: '#00ff00', name: '绿色' },
    };
    renderColorSettings();
    updateStatus('已恢复默认颜色');
  });
  
  // 应用颜色设置
  document.getElementById('applyColorsBtn')?.addEventListener('click', () => {
    applyDisplayColors();
    hideColorSettingsModal();
    updateStatus('显示颜色已更新');
  });
  
  // 点击颜色设置弹窗背景关闭
  document.getElementById('colorSettingsModal')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      hideColorSettingsModal();
    }
  });
}

function showAdvancedPanel(solution: string, steps: number): void {
  const panel = document.getElementById('advancedSolutionPanel');
  const textEl = document.getElementById('advancedSolutionText');
  const stepsEl = document.getElementById('solutionSteps');
  
  if (panel) panel.style.display = 'block';
  if (textEl) textEl.textContent = formatSolution(solution);
  if (stepsEl) stepsEl.textContent = `${steps}步`;
}

function hideAdvancedPanel(): void {
  const panel = document.getElementById('advancedSolutionPanel');
  if (panel) panel.style.display = 'none';
}

// 显示单步执行面板
function showStepPanel(title: string, solution: Rotation[]): void {
  const panel = document.getElementById('stepExecutePanel');
  const titleEl = document.getElementById('stepPanelTitle');
  const textEl = document.getElementById('stepSolutionText');
  const progressEl = document.getElementById('stepProgress');
  
  if (panel) panel.style.display = 'block';
  if (titleEl) titleEl.textContent = title;
  if (textEl) textEl.textContent = solution.join(' ');
  if (progressEl) progressEl.textContent = `0/${solution.length}`;
  
  updateStepPanelUI();
}

// 隐藏单步执行面板
function hideStepPanel(): void {
  const panel = document.getElementById('stepExecutePanel');
  if (panel) panel.style.display = 'none';
}

// 更新单步面板UI
function updateStepPanelUI(): void {
  const progressEl = document.getElementById('stepProgress');
  const textEl = document.getElementById('stepSolutionText');
  const prevBtn = document.getElementById('prevStepBtn');
  const nextBtn = document.getElementById('nextStepBtn');
  const autoBtn = document.getElementById('autoExecuteBtn');
  
  if (!pendingSolution) return;
  
  const total = pendingSolution.length;
  
  // 更新进度
  if (progressEl) {
    progressEl.textContent = `${currentStepIndex}/${total}`;
  }
  
  // 高亮当前步骤
  if (textEl) {
    const steps = pendingSolution.map((step, i) => {
      if (i < currentStepIndex) {
        return `<span class="step-done">${step}</span>`;
      } else if (i === currentStepIndex) {
        return `<span class="step-current">${step}</span>`;
      } else {
        return step;
      }
    }).join(' ');
    textEl.innerHTML = steps;
  }
  
  // 更新按钮状态
  if (prevBtn) {
    (prevBtn as HTMLButtonElement).disabled = currentStepIndex <= 0;
  }
  if (nextBtn) {
    (nextBtn as HTMLButtonElement).disabled = currentStepIndex >= total;
  }
  if (autoBtn) {
    (autoBtn as HTMLButtonElement).disabled = currentStepIndex >= total;
  }
}

// 获取逆操作
function getInverseRotation(rotation: Rotation): Rotation {
  // 如果是双倍旋转，逆操作是其本身
  if (rotation.includes('2')) {
    return rotation;
  }
  
  // 否则，去掉或添加 '
  if (rotation.includes("'")) {
    return rotation.replace("'", "") as Rotation;
  } else {
    return (rotation + "'") as Rotation;
  }
}

function updateStatus(text: string): void {
  const statusText = document.getElementById('statusText');
  if (statusText) {
    statusText.textContent = text;
  }
}

function updateStepCounter(current: number, total: number): void {
  const stepCounter = document.getElementById('stepCounter');
  if (stepCounter) {
    stepCounter.textContent = `${current}/${total}`;
    stepCounter.style.display = 'inline-block';
  }
}

function clearStepCounter(): void {
  const stepCounter = document.getElementById('stepCounter');
  if (stepCounter) {
    stepCounter.style.display = 'none';
  }
}

function showCelebration(): void {
  const modal = document.getElementById('celebrationModal');
  if (modal) {
    modal.style.display = 'flex';
  }
}

function hideCelebration(): void {
  const modal = document.getElementById('celebrationModal');
  if (modal) {
    modal.style.display = 'none';
  }
}

function checkAndCelebrate(): void {
  if (rubiksCube.isSolved() && rubiksCube.getHistory().length > 0) {
    showCelebration();
    rubiksCube.clearHistory();
    updateHistoryDisplay();
    updateStatus('任务完成');
  }
}

// ===== 显示颜色设置功能 =====

function showColorSettingsModal(): void {
  renderColorSettings();
  const modal = document.getElementById('colorSettingsModal');
  if (modal) {
    modal.style.display = 'flex';
  }
}

function hideColorSettingsModal(): void {
  const modal = document.getElementById('colorSettingsModal');
  if (modal) {
    modal.style.display = 'none';
  }
  hideFaceColorPicker();
  currentColoringFace = null;
  document.querySelectorAll('.color-settings-face').forEach(f => f.classList.remove('selected'));
}

// 显示面的颜色选择器
function showFaceColorPicker(faceElement: HTMLElement): void {
  const picker = document.getElementById('faceColorPicker');
  if (!picker) return;
  
  // 计算位置
  const rect = faceElement.getBoundingClientRect();
  
  // 弹窗尺寸
  const pickerWidth = 180;
  const pickerHeight = 200;
  const windowWidth = window.innerWidth;
  const windowHeight = window.innerHeight;
  
  // 默认显示在面右侧
  let left = rect.right + 10;
  let top = rect.top;
  
  // 边界检测：如果右侧空间不足，显示在左侧
  if (left + pickerWidth > windowWidth) {
    left = rect.left - pickerWidth - 10;
  }
  
  // 边界检测：如果底部空间不足，向上调整
  if (top + pickerHeight > windowHeight) {
    top = windowHeight - pickerHeight - 20;
  }
  
  // 确保不超出顶部
  if (top < 10) {
    top = 10;
  }
  
  // 确保不超出左侧
  if (left < 10) {
    left = 10;
  }
  
  picker.style.left = `${left}px`;
  picker.style.top = `${top}px`;
  picker.style.display = 'block';
}

// 隐藏面的颜色选择器
function hideFaceColorPicker(): void {
  const picker = document.getElementById('faceColorPicker');
  if (picker) {
    picker.style.display = 'none';
  }
}

function renderColorSettings(): void {
  const faces = ['U', 'D', 'F', 'B', 'R', 'L'];
  faces.forEach(face => {
    const preview = document.getElementById(`colorPreview${face}`);
    const nameEl = document.getElementById(`colorName${face}`);
    if (preview && nameEl) {
      preview.style.backgroundColor = displayColors[face].color;
      nameEl.textContent = displayColors[face].name;
    }
  });
}

function applyDisplayColors(): void {
  if (rubiksCube) {
    rubiksCube.setDisplayColors(displayColors);
  }
  // 同步更新输入状态弹窗中的颜色选项
  updateInputColorOptions();
  // 重新渲染输入状态的展开图
  renderInputCubeState();
}

// 更新输入状态弹窗中的颜色选项样式
function updateInputColorOptions(): void {
  const colorOptions = document.querySelectorAll('.color-option');
  colorOptions.forEach(option => {
    const face = (option as HTMLElement).dataset.color || '';
    if (displayColors[face]) {
      const preview = option.querySelector('.color-preview') as HTMLElement;
      if (preview) {
        preview.style.background = displayColors[face].color;
      }
      // 同时更新名称
      const nameEl = option.querySelector('.color-name') as HTMLElement;
      if (nameEl) {
        nameEl.textContent = displayColors[face].name;
      }
      // 更新 title
      (option as HTMLElement).title = `${displayColors[face].name}(${face})`;
    }
  });
}

// ===== 输入魔方状态功能 =====

// 获取颜色值（从displayColors动态获取）
function getColorValue(face: string): string {
  return displayColors[face]?.color || '#333';
}

// 初始化输入状态（已还原状态）
function initInputCubeState(): void {
  inputCubeState = {
    'U': ['U', 'U', 'U', 'U', 'U', 'U', 'U', 'U', 'U'],
    'D': ['D', 'D', 'D', 'D', 'D', 'D', 'D', 'D', 'D'],
    'F': ['F', 'F', 'F', 'F', 'F', 'F', 'F', 'F', 'F'],
    'B': ['B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B'],
    'R': ['R', 'R', 'R', 'R', 'R', 'R', 'R', 'R', 'R'],
    'L': ['L', 'L', 'L', 'L', 'L', 'L', 'L', 'L', 'L'],
  };
  renderInputCubeState();
}

// 从魔方当前状态同步到 inputCubeState
function syncInputStateFromCube(): void {
  if (rubiksCube) {
    inputCubeState = rubiksCube.getCurrentState();
  } else {
    initInputCubeState();
  }
  renderInputCubeState();
  updateInputColorOptions();
}

// 渲染输入魔方状态
function renderInputCubeState(): void {
  document.querySelectorAll('.face-cell').forEach(cell => {
    const face = (cell as HTMLElement).dataset.face || '';
    const index = parseInt((cell as HTMLElement).dataset.index || '0');
    const color = inputCubeState[face]?.[index] || 'U';
    updateInputCellColor(cell as HTMLElement, color);
  });
}

// 更新单个格子颜色
function updateInputCellColor(cell: HTMLElement, colorCode: string): void {
  cell.style.backgroundColor = getColorValue(colorCode);
  cell.dataset.colorCode = colorCode;
}

// 显示输入弹窗
function showInputModal(): void {
  const modal = document.getElementById('inputStateModal');
  if (modal) {
    modal.style.display = 'flex';
  }
}

// 隐藏输入弹窗
function hideInputModal(): void {
  const modal = document.getElementById('inputStateModal');
  if (modal) {
    modal.style.display = 'none';
  }
  hideColorPicker();
}

// 显示颜色选择弹窗
function showColorPicker(event: MouseEvent): void {
  const popup = document.getElementById('colorPickerPopup');
  if (popup) {
    // 计算弹窗位置
    const x = event.clientX;
    const y = event.clientY;
    
    // 确保弹窗在视口内
    const popupWidth = 200;
    const popupHeight = 180;
    const windowWidth = window.innerWidth;
    const windowHeight = window.innerHeight;
    
    let left = x + 10;
    let top = y + 10;
    
    if (left + popupWidth > windowWidth) {
      left = x - popupWidth - 10;
    }
    if (top + popupHeight > windowHeight) {
      top = y - popupHeight - 10;
    }
    
    popup.style.left = `${left}px`;
    popup.style.top = `${top}px`;
    popup.style.display = 'block';
  }
}

// 隐藏颜色选择弹窗
function hideColorPicker(): void {
  const popup = document.getElementById('colorPickerPopup');
  if (popup) {
    popup.style.display = 'none';
  }
}

// 应用输入状态到魔方
function applyInputCubeState(): void {
  // 确保所有面都已初始化
  const faces = ['U', 'R', 'F', 'D', 'L', 'B'];
  for (const face of faces) {
    if (!inputCubeState[face] || inputCubeState[face].length !== 9) {
      // 初始化该面
      inputCubeState[face] = [face, face, face, face, face, face, face, face, face];
    }
  }
  
  // 将状态转换为cubejs格式字符串
  // cubejs格式: UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB
  const stateString = 
    inputCubeState['U'].join('') +
    inputCubeState['R'].join('') +
    inputCubeState['F'].join('') +
    inputCubeState['D'].join('') +
    inputCubeState['L'].join('') +
    inputCubeState['B'].join('');
  
  if (stateString.length !== 54) {
    console.error('Invalid state string length:', stateString.length);
    return;
  }
  
  if (rubiksCube) {
    rubiksCube.setState(stateString);
    // 重新应用显示颜色（因为 setState 会重置颜色）
    rubiksCube.setDisplayColors(displayColors);
    rubiksCube.clearHistory();
  }
}

function updateHistoryDisplay(): void {
  const historyList = document.getElementById('historyList');
  const historyCount = document.getElementById('historyCount');
  const history = rubiksCube.getHistory();
  
  if (historyCount) {
    historyCount.textContent = `${history.length}`;
  }
  
  if (historyList) {
    if (history.length === 0) {
      historyList.innerHTML = '<span class="empty-hint">〉 等待输入...</span>';
    } else {
      const displayHistory = history.slice(-40);
      let html = '<div class="history-items">';
      displayHistory.forEach((move) => {
        const isPrime = move.includes("'");
        html += `<span class="history-item ${isPrime ? 'prime' : ''}">${move}</span>`;
      });
      html += '</div>';
      historyList.innerHTML = html;
    }
  }
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
