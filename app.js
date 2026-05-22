// Wait for DOM to load
document.addEventListener('DOMContentLoaded', () => {
  // Initialize Lucide Icons
  lucide.createIcons();

  // Elements
  const kSlider = document.getElementById('k-slider');
  const kValueDisplay = document.getElementById('k-value-display');
  const maxKDisplay = document.getElementById('max-k-display');
  const btnPlayPause = document.getElementById('btn-play-pause');
  const btnReset = document.getElementById('btn-reset');
  const btnLearn = document.getElementById('btn-learn');
  const btnCloseMath = document.getElementById('btn-close-math');
  const mathModal = document.getElementById('math-modal');
  const loadingSpinner = document.getElementById('loading-spinner');
  const reconstructTimeBadge = document.getElementById('reconstruct-time');
  
  // Config Bar Controls
  const sourceButtons = document.querySelectorAll('[data-source]');
  const resSelect = document.getElementById('res-select');
  const algoSelect = document.getElementById('algo-select');
  const modeSelect = document.getElementById('mode-select');
  const fileUpload = document.getElementById('file-upload');
  
  // Canvases
  const canvasOriginal = document.getElementById('canvas-original');
  const canvasReconstructed = document.getElementById('canvas-reconstructed');
  const canvasBasis = document.getElementById('canvas-basis');
  const ctxOriginal = canvasOriginal.getContext('2d');
  const ctxReconstructed = canvasReconstructed.getContext('2d');
  const ctxBasis = canvasBasis.getContext('2d');

  // In-memory canvases for high-clarity SVD computation
  const memCanvas = document.createElement('canvas');
  const memCtx = memCanvas.getContext('2d');
  const reconMemCanvas = document.createElement('canvas');
  const reconMemCtx = reconMemCanvas.getContext('2d');
  
  // Dimensions elements
  const dimOriginal = document.getElementById('dim-original');
  const dimReconstructed = document.getElementById('dim-reconstructed');
  
  // Split View Elements
  const btnSideBySide = document.getElementById('view-side-by-side');
  const btnSplit = document.getElementById('view-split');
  const sideBySideView = document.getElementById('side-by-side-view');
  const splitView = document.getElementById('split-view');
  const splitWrapper = document.getElementById('split-wrapper');
  const splitResizable = document.getElementById('split-resizable-container');
  const splitHandle = document.getElementById('split-handle-bar');
  const canvasSplitOriginal = document.getElementById('canvas-split-original');
  const canvasSplitReconstructed = document.getElementById('canvas-split-reconstructed');
  const ctxSplitOriginal = canvasSplitOriginal.getContext('2d');
  const ctxSplitReconstructed = canvasSplitReconstructed.getContext('2d');
  
  // Metrics Elements
  const metricRatio = document.getElementById('metric-ratio');
  const metricSavings = document.getElementById('metric-savings');
  const savingsProgress = document.getElementById('savings-progress');
  const metricPsnr = document.getElementById('metric-psnr');
  const metricPsnrQuality = document.getElementById('metric-psnr-quality');
  const metricMse = document.getElementById('metric-mse');
  
  // Chart Elements
  const btnShowScree = document.getElementById('show-scree-chart');
  const btnShowEnergy = document.getElementById('show-energy-chart');
  
  // Basis Inspector Elements
  const basisLabel = document.getElementById('basis-label');
  const basisVal = document.getElementById('basis-val');
  const basisEnergy = document.getElementById('basis-energy');
  const basisNature = document.getElementById('basis-nature');
  const btnBasisPrev = document.getElementById('btn-basis-prev');
  const btnBasisNext = document.getElementById('btn-basis-next');
  const basisIdxInput = document.getElementById('basis-idx-input');
  const basisTotal = document.getElementById('basis-total');

  // Application State
  let state = {
    source: 'logo',          // logo, mandala, sunset, text, uploaded
    uploadedImageSrc: null,  // base64 url
    algorithm: 'global',     // global, block
    resolution: 256,        // 64, 128, 256, 512
    mode: 'grayscale',       // grayscale, rgb
    k: 256,                  // default to maximum rank (100% quality)
    isPlaying: false,
    chartType: 'scree',      // scree, energy
    inspectorIndex: 1,       // 1-indexed
    originalPixels: null,    // { r: 2D array, g: 2D array, b: 2D array, gray: 2D array }
    svdResults: null,        // { gray: SVD, r: SVD, g: SVD, b: SVD }
    isSvdValid: false
  };

  // Safe fetch global ML library classes
  const MLMatrix = window.ML || window.mlMatrix || window.MLMatrix;
  if (!MLMatrix) {
    console.error("MLMatrix library failed to load from CDN!");
  }
  const Matrix = MLMatrix ? MLMatrix.Matrix : null;
  const SVD = MLMatrix ? (MLMatrix.SingularValueDecomposition || MLMatrix.SVD) : null;

  // Reusable Chart Instance
  let chartInstance = null;

  /* ==========================================================================
     Procedural Image Generators (No CORS issues, 100% reliable)
     ========================================================================== */
  
  function drawMandala(ctx, size) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, size, size);
    
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = size > 128 ? 1.5 : 1.0;
    const cx = size / 2;
    const cy = size / 2;
    const maxR = size * 0.45;
    
    // Draw concentric shapes
    ctx.beginPath();
    ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
    ctx.stroke();
    
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.4, 0, Math.PI * 2);
    ctx.stroke();

    // Symmetrical petals
    const petals = 12;
    for (let i = 0; i < petals; i++) {
      const angle = (i * Math.PI * 2) / petals;
      
      // Draw lines
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * maxR, cy + Math.sin(angle) * maxR);
      ctx.stroke();
      
      // Draw petal circles
      ctx.beginPath();
      ctx.arc(
        cx + Math.cos(angle) * maxR * 0.65,
        cy + Math.sin(angle) * maxR * 0.65,
        maxR * 0.3,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }

    // Mathematical grid overlay
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.4)'; // Teal accents
    ctx.beginPath();
    for (let i = 0; i < size; i += size / 8) {
      ctx.moveTo(i, 0); ctx.lineTo(i, size);
      ctx.moveTo(0, i); ctx.lineTo(size, i);
    }
    ctx.stroke();
  }

  function drawSunset(ctx, size) {
    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#1e1b4b'); // Deep indigo
    grad.addColorStop(0.4, '#4c1d95'); // Purple
    grad.addColorStop(0.7, '#be123c'); // Red-rose
    grad.addColorStop(0.9, '#f59e0b'); // Yellow
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Glowing Radial Sun
    const sunGrad = ctx.createRadialGradient(
      size * 0.5, size * 0.7, 0,
      size * 0.5, size * 0.7, size * 0.25
    );
    sunGrad.addColorStop(0, '#ffffff');
    sunGrad.addColorStop(0.2, '#fef08a'); // light yellow
    sunGrad.addColorStop(0.6, '#f97316'); // orange
    sunGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.7, size * 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Silhouetted Hills/Mountains (Math Curves)
    ctx.fillStyle = '#090514'; // Dark silhouette
    ctx.beginPath();
    ctx.moveTo(0, size);
    for (let x = 0; x <= size; x++) {
      const y = size * 0.8 + Math.sin(x * 0.04) * (size * 0.05) + Math.cos(x * 0.015) * (size * 0.03);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(size, size);
    ctx.fill();

    // Closer hill
    ctx.fillStyle = '#020005';
    ctx.beginPath();
    ctx.moveTo(0, size);
    for (let x = 0; x <= size; x++) {
      const y = size * 0.9 + Math.sin(x * 0.07 + 3) * (size * 0.03);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(size, size);
    ctx.fill();
  }

  function drawTextShapes(ctx, size) {
    ctx.fillStyle = '#0f172a'; // slate-900
    ctx.fillRect(0, 0, size, size);

    // Some colored shape background
    ctx.fillStyle = 'rgba(99, 102, 241, 0.4)'; // Indigo
    ctx.beginPath();
    ctx.moveTo(size * 0.1, size * 0.2);
    ctx.lineTo(size * 0.5, size * 0.1);
    ctx.lineTo(size * 0.3, size * 0.6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(168, 85, 247, 0.4)'; // Purple circle
    ctx.beginPath();
    ctx.arc(size * 0.75, size * 0.3, size * 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(6, 182, 212, 0.4)'; // Teal rect
    ctx.fillRect(size * 0.55, size * 0.55, size * 0.35, size * 0.35);

    // Bold Text
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Scale font size based on canvas size
    const fontSizeMain = Math.round(size * 0.18);
    const fontSizeSub = Math.round(size * 0.08);

    ctx.font = `bold ${fontSizeMain}px var(--font-sans)`;
    ctx.fillText('SVD', size * 0.5, size * 0.45);

    ctx.fillStyle = '#a5b4fc';
    ctx.font = `${fontSizeSub}px var(--font-mono)`;
    ctx.fillText('A = U Σ Vᵀ', size * 0.5, size * 0.65);
    
    // Sharp high-frequency grid line
    ctx.strokeStyle = '#ef4444'; // Bright red line
    ctx.lineWidth = size > 128 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.78);
    ctx.lineTo(size, size * 0.78);
    ctx.stroke();
  }

  /* ==========================================================================
     Core SVD & Image Processing Pipeline
     ========================================================================== */

  const DISPLAY_MAX_SIZE = 800;

  // Load target image or shape into canvases
  function loadImageSource() {
    state.isSvdValid = false;
    showLoader(true);
    
    const size = state.algorithm === 'block' ? DISPLAY_MAX_SIZE : state.resolution;
    
    // Set split canvas size to the mathematical resolution
    canvasSplitOriginal.width = size;
    canvasSplitOriginal.height = size;
    canvasSplitReconstructed.width = size;
    canvasSplitReconstructed.height = size;

    if (state.source === 'mandala') {
      canvasOriginal.width = DISPLAY_MAX_SIZE;
      canvasOriginal.height = DISPLAY_MAX_SIZE;
      canvasReconstructed.width = DISPLAY_MAX_SIZE;
      canvasReconstructed.height = DISPLAY_MAX_SIZE;
      ctxOriginal.clearRect(0, 0, DISPLAY_MAX_SIZE, DISPLAY_MAX_SIZE);
      drawMandala(ctxOriginal, DISPLAY_MAX_SIZE);
      
      memCanvas.width = size;
      memCanvas.height = size;
      memCtx.drawImage(canvasOriginal, 0, 0, size, size);
      finalizeImageLoading();
    } else if (state.source === 'sunset') {
      canvasOriginal.width = DISPLAY_MAX_SIZE;
      canvasOriginal.height = DISPLAY_MAX_SIZE;
      canvasReconstructed.width = DISPLAY_MAX_SIZE;
      canvasReconstructed.height = DISPLAY_MAX_SIZE;
      ctxOriginal.clearRect(0, 0, DISPLAY_MAX_SIZE, DISPLAY_MAX_SIZE);
      drawSunset(ctxOriginal, DISPLAY_MAX_SIZE);
      
      memCanvas.width = size;
      memCanvas.height = size;
      memCtx.drawImage(canvasOriginal, 0, 0, size, size);
      finalizeImageLoading();
    } else if (state.source === 'text') {
      canvasOriginal.width = DISPLAY_MAX_SIZE;
      canvasOriginal.height = DISPLAY_MAX_SIZE;
      canvasReconstructed.width = DISPLAY_MAX_SIZE;
      canvasReconstructed.height = DISPLAY_MAX_SIZE;
      ctxOriginal.clearRect(0, 0, DISPLAY_MAX_SIZE, DISPLAY_MAX_SIZE);
      drawTextShapes(ctxOriginal, DISPLAY_MAX_SIZE);
      
      memCanvas.width = size;
      memCanvas.height = size;
      memCtx.drawImage(canvasOriginal, 0, 0, size, size);
      finalizeImageLoading();
    } else if (state.source === 'logo') {
      const img = new Image();
      img.onload = () => {
        try {
          const imgWidth = img.naturalWidth || img.width || DISPLAY_MAX_SIZE;
          const imgHeight = img.naturalHeight || img.height || DISPLAY_MAX_SIZE;
          let aspect = imgWidth / imgHeight;
          let w = DISPLAY_MAX_SIZE;
          let h = DISPLAY_MAX_SIZE;
          if (aspect >= 1) {
            w = DISPLAY_MAX_SIZE;
            h = Math.round(DISPLAY_MAX_SIZE / aspect);
          } else {
            h = DISPLAY_MAX_SIZE;
            w = Math.round(DISPLAY_MAX_SIZE * aspect);
          }
          canvasOriginal.width = w;
          canvasOriginal.height = h;
          canvasReconstructed.width = w;
          canvasReconstructed.height = h;
          
          ctxOriginal.clearRect(0, 0, w, h);
          ctxOriginal.drawImage(img, 0, 0, w, h);
          
          memCanvas.width = size;
          memCanvas.height = size;
          memCtx.drawImage(canvasOriginal, 0, 0, size, size);
          finalizeImageLoading();
        } catch (err) {
          console.warn("CORS Security issue with local logo, falling back to Sunset gradient.");
          state.source = 'sunset';
          updateSourceButtons();
          loadImageSource();
        }
      };
      img.onerror = () => {
        console.warn("Could not load logo.png, falling back to Sunset gradient.");
        state.source = 'sunset';
        updateSourceButtons();
        loadImageSource();
      };
      img.src = 'logo.png';
    } else if (state.source === 'uploaded' && state.uploadedImageSrc) {
      const img = new Image();
      img.onload = () => {
        try {
          const imgWidth = img.naturalWidth || img.width || DISPLAY_MAX_SIZE;
          const imgHeight = img.naturalHeight || img.height || DISPLAY_MAX_SIZE;
          let aspect = imgWidth / imgHeight;
          let w = DISPLAY_MAX_SIZE;
          let h = DISPLAY_MAX_SIZE;
          if (aspect >= 1) {
            w = DISPLAY_MAX_SIZE;
            h = Math.round(DISPLAY_MAX_SIZE / aspect);
          } else {
            h = DISPLAY_MAX_SIZE;
            w = Math.round(DISPLAY_MAX_SIZE * aspect);
          }
          canvasOriginal.width = w;
          canvasOriginal.height = h;
          canvasReconstructed.width = w;
          canvasReconstructed.height = h;
          
          ctxOriginal.clearRect(0, 0, w, h);
          ctxOriginal.drawImage(img, 0, 0, w, h);
          
          memCanvas.width = size;
          memCanvas.height = size;
          memCtx.drawImage(canvasOriginal, 0, 0, size, size);
          finalizeImageLoading();
        } catch (err) {
          console.error("CORS security error with uploaded image, drawing fallback");
          state.source = 'sunset';
          updateSourceButtons();
          loadImageSource();
        }
      };
      img.onerror = () => {
        console.error("Error loading uploaded image");
        state.source = 'sunset';
        updateSourceButtons();
        loadImageSource();
      };
      img.src = state.uploadedImageSrc;
    } else {
      canvasOriginal.width = DISPLAY_MAX_SIZE;
      canvasOriginal.height = DISPLAY_MAX_SIZE;
      canvasReconstructed.width = DISPLAY_MAX_SIZE;
      canvasReconstructed.height = DISPLAY_MAX_SIZE;
      ctxOriginal.clearRect(0, 0, DISPLAY_MAX_SIZE, DISPLAY_MAX_SIZE);
      drawSunset(ctxOriginal, DISPLAY_MAX_SIZE);
      
      memCanvas.width = size;
      memCanvas.height = size;
      memCtx.drawImage(canvasOriginal, 0, 0, size, size);
      finalizeImageLoading();
    }
  }

  function finalizeImageLoading() {
    // Update dimensions labels if they exist
    if (dimOriginal) dimOriginal.innerText = `${canvasOriginal.width} × ${canvasOriginal.height}`;
    if (dimReconstructed) dimReconstructed.innerText = `${canvasReconstructed.width} × ${canvasReconstructed.height}`;

    // Mirror onto split original canvas (used by the hidden split elements)
    ctxSplitOriginal.clearRect(0, 0, state.resolution, state.resolution);
    ctxSplitOriginal.drawImage(memCanvas, 0, 0);

    // Reset slider bounds
    kSlider.max = state.resolution;
    maxKDisplay.innerText = `${state.resolution} (Exact)`;
    
    // Adjust state.k to prioritize 100% identical quality by default
    state.k = state.resolution;
    kSlider.value = state.k;
    kValueDisplay.innerText = state.k;
    
    basisTotal.innerText = state.resolution;
    basisIdxInput.max = state.resolution;
    if (state.inspectorIndex > state.resolution) {
      state.inspectorIndex = 1;
      basisIdxInput.value = 1;
    }

    // Set timeout to let UI spinner render before hitting blocking SVD calculation
    setTimeout(computeSVD, 50);
  }

  // Extract pixel grids and compute SVDs
  function computeSVD() {
    if (!SVD) {
      showLoader(false);
      if (reconstructTimeBadge) {
        reconstructTimeBadge.innerHTML = `<i data-lucide="alert-circle"></i> SVD Failed`;
        lucide.createIcons();
      }
      return;
    }

    const size = state.algorithm === 'block' ? DISPLAY_MAX_SIZE : state.resolution;
    const imgData = memCtx.getImageData(0, 0, size, size);
    const pixels = imgData.data;

    // Pre-allocate arrays
    const rMatrix = Array.from({ length: size }, () => new Float64Array(size));
    const gMatrix = Array.from({ length: size }, () => new Float64Array(size));
    const bMatrix = Array.from({ length: size }, () => new Float64Array(size));
    const grayMatrix = Array.from({ length: size }, () => new Float64Array(size));

    // Convert pixel values (0-255) to matrix arrays
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const idx = (r * size + c) * 4;
        const R = pixels[idx];
        const G = pixels[idx + 1];
        const B = pixels[idx + 2];
        
        rMatrix[r][c] = R;
        gMatrix[r][c] = G;
        bMatrix[r][c] = B;
        
        // Luminosity method for grayscale conversion
        grayMatrix[r][c] = 0.299 * R + 0.587 * G + 0.114 * B;
      }
    }

    state.originalPixels = { r: rMatrix, g: gMatrix, b: bMatrix, gray: grayMatrix };

    // Perform actual Singular Value Decompositions (blocking thread)
    try {
      const startTime = performance.now();
      state.svdResults = {};

      if (state.algorithm === 'block') {
         const B = 32; // Block size
         state.blockSvdResults = { gray: [], r: [], g: [] , b: [] };
         const numBlocks = size / B;
         
         for (let by = 0; by < numBlocks; by++) {
           for (let bx = 0; bx < numBlocks; bx++) {
              const rBlock = Array.from({ length: B }, () => new Float64Array(B));
              const gBlock = Array.from({ length: B }, () => new Float64Array(B));
              const bBlock = Array.from({ length: B }, () => new Float64Array(B));
              const grayBlock = Array.from({ length: B }, () => new Float64Array(B));
              
              for (let r = 0; r < B; r++) {
                 for (let c = 0; c < B; c++) {
                    const py = by * B + r;
                    const px = bx * B + c;
                    rBlock[r][c] = rMatrix[py][px];
                    gBlock[r][c] = gMatrix[py][px];
                    bBlock[r][c] = bMatrix[py][px];
                    grayBlock[r][c] = grayMatrix[py][px];
                 }
              }
              
              if (state.mode === 'grayscale') {
                 state.blockSvdResults.gray.push(new SVD(new Matrix(grayBlock)));
              } else {
                 state.blockSvdResults.r.push(new SVD(new Matrix(rBlock)));
                 state.blockSvdResults.g.push(new SVD(new Matrix(gBlock)));
                 state.blockSvdResults.b.push(new SVD(new Matrix(bBlock)));
              }
           }
         }
      } else {
         if (state.mode === 'grayscale') {
           const mat = new Matrix(grayMatrix);
           state.svdResults.gray = new SVD(mat);
         } else {
           state.svdResults.r = new SVD(new Matrix(rMatrix));
           state.svdResults.g = new SVD(new Matrix(gMatrix));
           state.svdResults.b = new SVD(new Matrix(bMatrix));
         }
      }

      const totalTime = (performance.now() - startTime).toFixed(1);
      console.log(`SVD Decomposition completed in ${totalTime}ms`);
      if (reconstructTimeBadge) {
        reconstructTimeBadge.innerHTML = `<i data-lucide="cpu"></i> SVD: ${totalTime}ms`;
        lucide.createIcons();
      }

      state.isSvdValid = true;
      showLoader(false);

      // Render the reconstruction and graphs
      reconstructImage();
      renderSpectrumChart();
      renderBasisInspector();

    } catch (e) {
      console.error("Matrix SVD calculation error:", e);
      showLoader(false);
      if (reconstructTimeBadge) {
        reconstructTimeBadge.innerHTML = `<i data-lucide="alert-circle"></i> Math Error`;
        lucide.createIcons();
      }
    }
  }

  // Reconstruct matrix and update UI canvases
  function reconstructImage() {
    if (!state.isSvdValid) return;

    const size = state.algorithm === 'block' ? DISPLAY_MAX_SIZE : state.resolution;
    const k = parseInt(state.k);
    
    // Allocate drawing buffers on offscreen canvas
    reconMemCanvas.width = size;
    reconMemCanvas.height = size;
    const imgData = reconMemCtx.createImageData(size, size);
    const data = imgData.data;

    // Update all k-labels in UI
    document.querySelectorAll('.k-label').forEach(el => el.innerText = k);

    const startTime = performance.now();

    if (state.algorithm === 'block') {
      const B = 32;
      const numBlocks = size / B;
      // Map global k (0-resolution) to block k (1-B)
      const blockK = Math.max(1, Math.round((k / state.resolution) * B));
      
      document.querySelectorAll('.k-label').forEach(el => el.innerText = `${k} (Block K: ${blockK})`);

      let blockIdx = 0;
      for (let by = 0; by < numBlocks; by++) {
        for (let bx = 0; bx < numBlocks; bx++) {
           const rowOffsetGlobal = by * B;
           const colOffsetGlobal = bx * B;
           
           if (state.mode === 'grayscale') {
              const svd = state.blockSvdResults.gray[blockIdx];
              const U = svd.leftSingularVectors.to2DArray();
              const V = svd.rightSingularVectors.to2DArray();
              const s = svd.diagonal;
              
              for (let r = 0; r < B; r++) {
                 const uRow = U[r];
                 const rowIdx = rowOffsetGlobal + r;
                 for (let c = 0; c < B; c++) {
                    let sum = 0;
                    for (let m = 0; m < blockK; m++) sum += uRow[m] * s[m] * V[c][m];
                    const val = Math.max(0, Math.min(255, sum));
                    const idx = (rowIdx * size + (colOffsetGlobal + c)) * 4;
                    data[idx] = val; data[idx+1] = val; data[idx+2] = val; data[idx+3] = 255;
                 }
              }
           } else {
              const svdR = state.blockSvdResults.r[blockIdx];
              const svdG = state.blockSvdResults.g[blockIdx];
              const svdB = state.blockSvdResults.b[blockIdx];
              
              const Ur = svdR.leftSingularVectors.to2DArray(), Vr = svdR.rightSingularVectors.to2DArray(), sr = svdR.diagonal;
              const Ug = svdG.leftSingularVectors.to2DArray(), Vg = svdG.rightSingularVectors.to2DArray(), sg = svdG.diagonal;
              const Ub = svdB.leftSingularVectors.to2DArray(), Vb = svdB.rightSingularVectors.to2DArray(), sb = svdB.diagonal;
              
              for (let r = 0; r < B; r++) {
                 const urRow = Ur[r], ugRow = Ug[r], ubRow = Ub[r];
                 const rowIdx = rowOffsetGlobal + r;
                 for (let c = 0; c < B; c++) {
                    let sumR = 0, sumG = 0, sumB = 0;
                    const vrCol = Vr[c], vgCol = Vg[c], vbCol = Vb[c];
                    for (let m = 0; m < blockK; m++) {
                       sumR += urRow[m] * sr[m] * vrCol[m];
                       sumG += ugRow[m] * sg[m] * vgCol[m];
                       sumB += ubRow[m] * sb[m] * vbCol[m];
                    }
                    const idx = (rowIdx * size + (colOffsetGlobal + c)) * 4;
                    data[idx] = Math.max(0, Math.min(255, sumR));
                    data[idx+1] = Math.max(0, Math.min(255, sumG));
                    data[idx+2] = Math.max(0, Math.min(255, sumB));
                    data[idx+3] = 255;
                 }
              }
           }
           blockIdx++;
        }
      }
    } else {
      // Keep structures flattened as standard nested arrays for raw speed
      if (state.mode === 'grayscale') {
        const svd = state.svdResults.gray;
        const U = svd.leftSingularVectors.to2DArray();
        const V = svd.rightSingularVectors.to2DArray();
        const s = svd.diagonal;

        for (let r = 0; r < size; r++) {
          const uRow = U[r];
          const rowOffset = r * size;
          for (let c = 0; c < size; c++) {
            let sum = 0;
            for (let m = 0; m < k; m++) {
              sum += uRow[m] * s[m] * V[c][m];
            }
            const val = Math.max(0, Math.min(255, sum));
            const idx = (rowOffset + c) * 4;
            data[idx] = val;
            data[idx + 1] = val;
            data[idx + 2] = val;
            data[idx + 3] = 255;
          }
        }
      } else {
        // Color Mode
        const svdR = state.svdResults.r;
        const svdG = state.svdResults.g;
        const svdB = state.svdResults.b;

        const Ur = svdR.leftSingularVectors.to2DArray();
        const Vr = svdR.rightSingularVectors.to2DArray();
        const sr = svdR.diagonal;

        const Ug = svdG.leftSingularVectors.to2DArray();
        const Vg = svdG.rightSingularVectors.to2DArray();
        const sg = svdG.diagonal;

        const Ub = svdB.leftSingularVectors.to2DArray();
        const Vb = svdB.rightSingularVectors.to2DArray();
        const sb = svdB.diagonal;

        for (let r = 0; r < size; r++) {
          const urRow = Ur[r];
          const ugRow = Ug[r];
          const ubRow = Ub[r];
          const rowOffset = r * size;

          for (let c = 0; c < size; c++) {
            let sumR = 0;
            let sumG = 0;
            let sumB = 0;
            const vrCol = Vr[c];
            const vgCol = Vg[c];
            const vbCol = Vb[c];

            for (let m = 0; m < k; m++) {
              const sm = sr[m];
              sumR += urRow[m] * sm * vrCol[m];
              sumG += ugRow[m] * sg[m] * vgCol[m];
              sumB += ubRow[m] * sb[m] * vbCol[m];
            }

            const idx = (rowOffset + c) * 4;
            data[idx] = Math.max(0, Math.min(255, sumR));
            data[idx + 1] = Math.max(0, Math.min(255, sumG));
            data[idx + 2] = Math.max(0, Math.min(255, sumB));
            data[idx + 3] = 255;
          }
        }
      }
    }

    // Put image data to offscreen canvas
    reconMemCtx.putImageData(imgData, 0, 0);

    // Draw the offscreen canvas stretched onto the visible canvas
    ctxReconstructed.clearRect(0, 0, canvasReconstructed.width, canvasReconstructed.height);
    ctxReconstructed.drawImage(reconMemCanvas, 0, 0, canvasReconstructed.width, canvasReconstructed.height);

    // Update split workspace reconstructed canvas
    ctxSplitReconstructed.clearRect(0, 0, size, size);
    ctxSplitReconstructed.drawImage(reconMemCanvas, 0, 0);

    const execTime = (performance.now() - startTime).toFixed(1);
    console.log(`Reconstruction (k=${k}) completed in ${execTime}ms`);

    // Calculate metrics
    calculateMetrics(data);

    // Redraw charts vertical k-marker indicator if it exists
    updateChartAnnotation(k);
  }

  // Normalization helper
  function calculateMetrics(reconstructedBytes) {
    const size = state.algorithm === 'block' ? DISPLAY_MAX_SIZE : state.resolution;
    const k = parseInt(state.k);
    
    // 1. Storage Calculations
    const originalCount = state.mode === 'grayscale' ? (size * size) : (3 * size * size);
    let compressedCount = 0;
    
    if (state.algorithm === 'block') {
      const B = 32;
      const numBlocks = (size / B) * (size / B);
      const blockK = Math.max(1, Math.round((k / state.resolution) * B));
      compressedCount = state.mode === 'grayscale' 
        ? numBlocks * blockK * (B + B + 1)
        : 3 * numBlocks * blockK * (B + B + 1);
    } else {
      compressedCount = state.mode === 'grayscale' 
        ? k * (size + size + 1)
        : 3 * k * (size + size + 1);
    }

    const ratio = originalCount / compressedCount;
    const savings = (1 - (compressedCount / originalCount)) * 100;

    if (metricRatio) metricRatio.innerText = `${ratio.toFixed(1)}x`;
    if (metricSavings) metricSavings.innerText = `${savings.toFixed(1)}%`;
    if (savingsProgress) savingsProgress.style.width = `${savings}%`;
    
    // Update Size Labels Below Image
    const lblOrig = document.getElementById('label-orig-size');
    const lblComp = document.getElementById('label-comp-size');
    if (lblOrig) lblOrig.innerText = `${(originalCount / 1024).toFixed(1)} KB`;
    if (lblComp) lblComp.innerText = `${(compressedCount / 1024).toFixed(1)} KB`;

    // 2. Error Calculations (MSE & PSNR)
    let sumSquaredDiff = 0;
    
    // Extract original pixels directly for comparisons from offscreen canvas
    const originalImgData = memCtx.getImageData(0, 0, size, size);
    const originalBytes = originalImgData.data;
    
    const pixelCount = size * size;

    if (state.mode === 'grayscale') {
      // Grayscale mode has identical RGB bytes, compare R channel
      for (let i = 0; i < pixelCount; i++) {
        const origVal = originalBytes[i * 4];
        const reconVal = reconstructedBytes[i * 4];
        const diff = origVal - reconVal;
        sumSquaredDiff += diff * diff;
      }
      var mse = sumSquaredDiff / pixelCount;
    } else {
      // Color mode, compare R, G, B channels
      for (let i = 0; i < pixelCount; i++) {
        const idx = i * 4;
        const diffR = originalBytes[idx] - reconstructedBytes[idx];
        const diffG = originalBytes[idx + 1] - reconstructedBytes[idx + 1];
        const diffB = originalBytes[idx + 2] - reconstructedBytes[idx + 2];
        sumSquaredDiff += (diffR * diffR + diffG * diffG + diffB * diffB);
      }
      var mse = sumSquaredDiff / (3 * pixelCount);
    }

    if (metricMse) metricMse.innerText = mse.toFixed(2);

    if (metricPsnr) {
      if (mse === 0) {
        metricPsnr.innerText = 'Infinity dB';
        if (metricPsnrQuality) {
          metricPsnrQuality.innerText = 'Exact Image';
          metricPsnrQuality.className = 'status-indicator quality-excellent';
        }
      } else {
        const psnr = 10 * Math.log10((255 * 255) / mse);
        metricPsnr.innerText = `${psnr.toFixed(2)} dB`;

        if (metricPsnrQuality) {
          if (psnr > 38) {
            metricPsnrQuality.innerText = 'Excellent';
            metricPsnrQuality.className = 'status-indicator quality-excellent';
          } else if (psnr >= 28) {
            metricPsnrQuality.innerText = 'Good Quality';
            metricPsnrQuality.className = 'status-indicator quality-good';
          } else {
            metricPsnrQuality.innerText = 'Poor Quality';
            metricPsnrQuality.className = 'status-indicator quality-poor';
          }
        }
      }
    }
  }

  // Draw specific basis component
  function renderBasisInspector() {
    if (!state.isSvdValid || state.algorithm === 'block') return;

    const size = state.resolution;
    const idx = parseInt(state.inspectorIndex) - 1; // 0-indexed internally

    // Resize canvas basis
    canvasBasis.width = size;
    canvasBasis.height = size;
    ctxBasis.clearRect(0, 0, size, size);

    // Fetch corresponding component vectors
    let U, V, sVal, totalEnergy;
    
    if (state.mode === 'grayscale') {
      const svd = state.svdResults.gray;
      U = svd.leftSingularVectors.to2DArray();
      V = svd.rightSingularVectors.to2DArray();
      sVal = svd.diagonal[idx];
      totalEnergy = svd.diagonal.reduce((acc, v) => acc + v*v, 0);
    } else {
      // Color mode, inspect the Red channel's basis for ease of visualization (classic spatial grids)
      const svd = state.svdResults.r;
      U = svd.leftSingularVectors.to2DArray();
      V = svd.rightSingularVectors.to2DArray();
      sVal = svd.diagonal[idx];
      totalEnergy = svd.diagonal.reduce((acc, v) => acc + v*v, 0);
    }

    const componentEnergyShare = ((sVal * sVal) / totalEnergy * 100).toFixed(3);

    // Compute basis matrix outer product: B_i = U_col * V_colᵀ
    const basisMatrix = Array.from({ length: size }, () => new Float64Array(size));
    let maxAbsVal = 0;

    for (let r = 0; r < size; r++) {
      const uVal = U[r][idx];
      for (let c = 0; c < size; c++) {
        const val = uVal * V[c][idx];
        basisMatrix[r][c] = val;
        const absVal = Math.abs(val);
        if (absVal > maxAbsVal) maxAbsVal = absVal;
      }
    }

    // Render basis grid. Map [-maxAbs, maxAbs] to [0, 255], 0 is 127.5 mid-gray
    const imgData = ctxBasis.createImageData(size, size);
    const data = imgData.data;

    for (let r = 0; r < size; r++) {
      const rowOffset = r * size;
      for (let c = 0; c < size; c++) {
        const val = basisMatrix[r][c];
        // Normalized mapped value
        const normVal = maxAbsVal > 0 ? 127.5 + 127.5 * (val / maxAbsVal) : 127.5;
        const idxPixel = (rowOffset + c) * 4;
        data[idxPixel] = normVal;
        data[idxPixel + 1] = normVal;
        data[idxPixel + 2] = normVal;
        data[idxPixel + 3] = 255;
      }
    }
    ctxBasis.putImageData(imgData, 0, 0);

    // Update inspector panel text details
    basisLabel.innerText = `Component #${idx + 1}`;
    basisVal.innerText = sVal.toFixed(3);
    basisEnergy.innerText = `${componentEnergyShare}%`;
    
    // Categorize frequency nature
    if (idx < 3) {
      basisNature.innerText = 'Important Visual Information (Core Structure)';
      basisNature.style.color = '#10b981'; // emerald
    } else if (idx < 15) {
      basisNature.innerText = 'Important Visual Information (Textures & Outlines)';
      basisNature.style.color = '#3b82f6'; // blue
    } else if (idx < size * 0.4) {
      basisNature.innerText = 'Redundant Data (High-frequency details)';
      basisNature.style.color = '#8b5cf6'; // violet
    } else {
      basisNature.innerText = 'Unnecessary Data (Noise & micro-textures)';
      basisNature.style.color = '#9ca3af'; // gray
    }
  }

  /* ==========================================================================
     Chart.js Data Visualization
     ========================================================================== */

  function renderSpectrumChart() {
    if (!state.isSvdValid || state.algorithm === 'block') return;

    const size = state.resolution;
    
    // Get singular values
    let diagonal;
    if (state.mode === 'grayscale') {
      diagonal = state.svdResults.gray.diagonal;
    } else {
      // In RGB mode, average the singular values of R, G, B for the chart line representation
      const sR = state.svdResults.r.diagonal;
      const sG = state.svdResults.g.diagonal;
      const sB = state.svdResults.b.diagonal;
      diagonal = sR.map((v, i) => (v + sG[i] + sB[i]) / 3);
    }

    const labels = Array.from({ length: size }, (_, i) => i + 1);

    if (state.chartType === 'scree') {
      // Y values are singular values directly
      var yData = diagonal;
      var yLabel = 'Significant Singular Value (σ_i)';
      var chartTitle = 'Significant Singular Value Identification';
    } else {
      // Y values are cumulative energy percentages
      const squaredS = diagonal.map(v => v * v);
      const totalSquaredS = squaredS.reduce((a, b) => a + b, 0);
      let cumulativeSum = 0;
      var yData = squaredS.map(v => {
        cumulativeSum += v;
        return (cumulativeSum / totalSquaredS) * 100;
      });
      var yLabel = 'Visual Information Preserved (%)';
      var chartTitle = 'Important Visual Information Retained (%)';
    }

    const ctx = document.getElementById('spectrum-chart').getContext('2d');

    // Destroy existing chart to rebuild clean canvas context
    if (chartInstance) {
      chartInstance.destroy();
    }

    chartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: yLabel,
          data: yData,
          borderColor: '#6366f1',
          borderWidth: 2,
          pointRadius: size > 128 ? 0 : 2,
          pointBackgroundColor: '#06b6d4',
          pointHoverRadius: 4,
          fill: true,
          backgroundColor: 'rgba(99, 102, 241, 0.05)',
          tension: 0.1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        onClick: (event, elements, chart) => {
          const activePoints = chart.getElementsAtEventForMode(event, 'nearest', { intersect: false }, true);
          if (activePoints.length > 0) {
            const index = activePoints[0].index; // 0-indexed
            state.inspectorIndex = index + 1;
            basisIdxInput.value = state.inspectorIndex;
            renderBasisInspector();
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: (context) => `Component #${context[0].label}`,
              label: (context) => ` ${yLabel}: ${context.raw.toFixed(2)}`
            }
          }
        },
        scales: {
          x: {
            title: { display: true, text: 'Component Index (i)', color: '#475569', font: { family: 'Outfit', weight: '500' } },
            grid: { color: 'rgba(0, 0, 0, 0.05)' },
            ticks: { color: '#64748b' }
          },
          y: {
            title: { display: true, text: yLabel, color: '#475569', font: { family: 'Outfit', weight: '500' } },
            grid: { color: 'rgba(0, 0, 0, 0.05)' },
            ticks: { color: '#64748b' },
            suggestedMax: state.chartType === 'energy' ? 100 : undefined,
            suggestedMin: state.chartType === 'energy' ? 0 : undefined
          }
        }
      }
    });

    updateChartAnnotation(state.k);
  }

  // Draw vertical vertical marker in Chart.js reflecting current k
  function updateChartAnnotation(k) {
    if (!chartInstance) return;
    
    // We add/edit a plugin to draw a vertical line indicator
    chartInstance.options.plugins.annotation = {
      annotations: {
        kLine: {
          type: 'line',
          xMin: k - 1, // index bounds
          xMax: k - 1,
          borderColor: 'rgba(6, 182, 212, 0.6)',
          borderWidth: 2,
          borderDash: [5, 5],
          label: {
            display: true,
            content: `k = ${k}`,
            position: 'top',
            backgroundColor: '#06b6d4',
            color: '#fff',
            font: { size: 10, weight: 'bold', family: 'Fira Code' }
          }
        }
      }
    };
    chartInstance.update('none'); // Update immediately without animation triggers
  }

  /* ==========================================================================
     Animation Controls (Play / Build-up)
     ========================================================================== */

  function startRebuildAnimation() {
    if (state.isPlaying) return;
    
    state.isPlaying = true;
    btnPlayPause.innerHTML = `<i data-lucide="pause"></i> <span>Pause Rebuild</span>`;
    lucide.createIcons();

    // Start interval
    state.animationInterval = setInterval(() => {
      let currentK = parseInt(kSlider.value);
      const limit = state.resolution;

      if (currentK >= limit) {
        // Reset or stop
        clearInterval(state.animationInterval);
        state.isPlaying = false;
        btnPlayPause.innerHTML = `<i data-lucide="play"></i> <span>Play Rebuild</span>`;
        lucide.createIcons();
      } else {
        // Increment k. Make it jump faster at high values to make animation quick
        let step = 1;
        if (currentK > 40) step = 2;
        if (currentK > 100) step = 4;
        
        currentK = Math.min(limit, currentK + step);
        kSlider.value = currentK;
        kValueDisplay.innerText = currentK;
        state.k = currentK;
        reconstructImage();
      }
    }, 80);
  }

  function pauseRebuildAnimation() {
    if (!state.isPlaying) return;
    clearInterval(state.animationInterval);
    state.isPlaying = false;
    btnPlayPause.innerHTML = `<i data-lucide="play"></i> <span>Play Rebuild</span>`;
    lucide.createIcons();
  }

  /* ==========================================================================
     Interactive Split / Compare Slider Logic
     ========================================================================== */

  let isDraggingSplit = false;

  function initSplitSlider() {
    // Width is always 256 for the preview layout box
    const bounds = splitWrapper.getBoundingClientRect();
    
    splitHandle.addEventListener('mousedown', (e) => {
      isDraggingSplit = true;
      e.preventDefault();
    });

    document.addEventListener('mouseup', () => {
      isDraggingSplit = false;
    });

    document.addEventListener('mousemove', (e) => {
      if (!isDraggingSplit) return;
      const rect = splitWrapper.getBoundingClientRect();
      let offsetX = e.clientX - rect.left;
      
      // Clamp values
      offsetX = Math.max(0, Math.min(rect.width, offsetX));
      
      const pct = (offsetX / rect.width) * 100;
      splitResizable.style.width = `${pct}%`;
      splitHandle.style.left = `${pct}%`;
    });

    // Mobile touch events
    splitHandle.addEventListener('touchstart', (e) => {
      isDraggingSplit = true;
    });

    document.addEventListener('touchend', () => {
      isDraggingSplit = false;
    });

    document.addEventListener('touchmove', (e) => {
      if (!isDraggingSplit) return;
      const rect = splitWrapper.getBoundingClientRect();
      const clientX = e.touches[0].clientX;
      let offsetX = clientX - rect.left;
      
      offsetX = Math.max(0, Math.min(rect.width, offsetX));
      const pct = (offsetX / rect.width) * 100;
      splitResizable.style.width = `${pct}%`;
      splitHandle.style.left = `${pct}%`;
    });
  }

  /* ==========================================================================
     UI Event Listeners & Binding
     ========================================================================== */

  // Slider change
  kSlider.addEventListener('input', (e) => {
    state.k = e.target.value;
    kValueDisplay.innerText = state.k;
    reconstructImage();
  });

  // Image comparison slider input handler
  const comparisonRangeInput = document.getElementById('slider-range');
  const comparisonSlider = document.querySelector('.comparison-slider');
  if (comparisonRangeInput && comparisonSlider) {
    comparisonRangeInput.addEventListener('input', (e) => {
      comparisonSlider.style.setProperty('--slider-pos', `${e.target.value}%`);
    });
  }

  // Play button click
  btnPlayPause.addEventListener('click', () => {
    if (state.isPlaying) {
      pauseRebuildAnimation();
    } else {
      // If we are at max, loop back to 1
      if (parseInt(kSlider.value) >= state.resolution) {
        kSlider.value = 1;
        state.k = 1;
        kValueDisplay.innerText = 1;
        reconstructImage();
      }
      startRebuildAnimation();
    }
  });

  // Reset button click
  btnReset.addEventListener('click', () => {
    pauseRebuildAnimation();
    kSlider.value = 1;
    state.k = 1;
    kValueDisplay.innerText = 1;
    reconstructImage();
  });

  // Math modal toggles
  btnLearn.addEventListener('click', () => {
    mathModal.classList.add('active');
  });

  btnCloseMath.addEventListener('click', () => {
    mathModal.classList.remove('active');
  });

  mathModal.addEventListener('click', (e) => {
    if (e.target === mathModal) {
      mathModal.classList.remove('active');
    }
  });

  // Advanced Analysis Toggle
  const btnToggleAdvanced = document.getElementById('btn-toggle-advanced');
  const advancedSection = document.getElementById('advanced-section');
  if (btnToggleAdvanced && advancedSection) {
    btnToggleAdvanced.addEventListener('click', () => {
      advancedSection.classList.toggle('hidden');
      if (!advancedSection.classList.contains('hidden')) {
        btnToggleAdvanced.innerHTML = '<i data-lucide="bar-chart-2"></i> Hide Mathematical Analysis';
        lucide.createIcons();
      } else {
        btnToggleAdvanced.innerHTML = '<i data-lucide="bar-chart-2"></i> Show Mathematical Analysis';
        lucide.createIcons();
      }
    });
  }

  // Source Buttons
  sourceButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      pauseRebuildAnimation();
      sourceButtons.forEach(b => b.classList.remove('active'));
      
      const source = btn.getAttribute('data-source');
      state.source = source;
      btn.classList.add('active');

      loadImageSource();
    });
  });

  function updateSourceButtons() {
    sourceButtons.forEach(btn => {
      const srcAttr = btn.getAttribute('data-source');
      if (srcAttr === state.source) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  // File Upload
  fileUpload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      pauseRebuildAnimation();
      const reader = new FileReader();
      reader.onload = (event) => {
        state.uploadedImageSrc = event.target.result;
        state.source = 'uploaded';
        
        // Remove active class from all static sources
        sourceButtons.forEach(b => b.classList.remove('active'));
        
        loadImageSource();
      };
      reader.readAsDataURL(file);
    }
  });

  // Resolution Select
  if (resSelect) {
    resSelect.addEventListener('change', (e) => {
      pauseRebuildAnimation();
      state.resolution = parseInt(e.target.value);
      loadImageSource();
    });
  }

  // Color Mode Select
  if (modeSelect) {
    algoSelect.addEventListener('change', (e) => {
    state.algorithm = e.target.value;
    
    // Toggle UI elements that don't apply to block SVD
    const basisCard = document.querySelector('.basis-inspector-card');
    const chartCard = document.querySelector('.chart-container');
    if (state.algorithm === 'block') {
       if(basisCard) basisCard.style.opacity = '0.3';
       if(chartCard) chartCard.style.opacity = '0.3';
    } else {
       if(basisCard) basisCard.style.opacity = '1';
       if(chartCard) chartCard.style.opacity = '1';
    }
    
    loadImageSource();
  });

  modeSelect.addEventListener('change', (e) => {
      pauseRebuildAnimation();
      state.mode = e.target.value;
      showLoader(true);
      setTimeout(computeSVD, 50);
    });
  }

  // Download Reconstructed SVD Image
  const btnDownload = document.getElementById('btn-download');
  const formatSelect = document.getElementById('format-select');
  if (btnDownload) {
    btnDownload.addEventListener('click', () => {
      const format = formatSelect ? formatSelect.value : 'image/png';
      const extension = format === 'image/jpeg' ? 'jpg' : 'png';
      const dataUrl = canvasReconstructed.toDataURL(format, 0.9); // 0.9 quality for JPEG
      const link = document.createElement('a');
      link.download = `svd_compressed_k${state.k}.${extension}`;
      link.href = dataUrl;
      link.click();
    });
  }

  // Preset Buttons
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      pauseRebuildAnimation();
      const pct = parseInt(btn.getAttribute('data-k-pct'));
      
      // Calculate actual k based on percent of resolution
      const targetK = Math.max(1, Math.round((pct / 100) * state.resolution));
      
      kSlider.value = targetK;
      state.k = targetK;
      kValueDisplay.innerText = targetK;
      reconstructImage();
    });
  });

  // Workspace View Toggles
  btnSideBySide.addEventListener('click', () => {
    btnSideBySide.classList.add('active');
    btnSplit.classList.remove('active');
    sideBySideView.classList.add('active');
    splitView.classList.remove('active');
  });

  btnSplit.addEventListener('click', () => {
    btnSplit.classList.add('active');
    btnSideBySide.classList.remove('active');
    splitView.classList.add('active');
    sideBySideView.classList.remove('active');
  });

  // Chart Toggles
  btnShowScree.addEventListener('click', () => {
    btnShowScree.classList.add('active');
    btnShowEnergy.classList.remove('active');
    state.chartType = 'scree';
    renderSpectrumChart();
  });

  btnShowEnergy.addEventListener('click', () => {
    btnShowEnergy.classList.add('active');
    btnShowScree.classList.remove('active');
    state.chartType = 'energy';
    renderSpectrumChart();
  });

  // Basis Inspector Navigation
  btnBasisPrev.addEventListener('click', () => {
    if (state.inspectorIndex > 1) {
      state.inspectorIndex--;
      basisIdxInput.value = state.inspectorIndex;
      renderBasisInspector();
    }
  });

  btnBasisNext.addEventListener('click', () => {
    if (state.inspectorIndex < state.resolution) {
      state.inspectorIndex++;
      basisIdxInput.value = state.inspectorIndex;
      renderBasisInspector();
    }
  });

  basisIdxInput.addEventListener('change', (e) => {
    let val = parseInt(e.target.value);
    if (isNaN(val) || val < 1) val = 1;
    if (val > state.resolution) val = state.resolution;
    
    state.inspectorIndex = val;
    basisIdxInput.value = val;
    renderBasisInspector();
  });

  // Helper loader function
  function showLoader(show) {
    if (show) {
      loadingSpinner.classList.add('active');
    } else {
      loadingSpinner.classList.remove('active');
    }
  }

  // Initialize
  initSplitSlider();
  loadImageSource();
});
