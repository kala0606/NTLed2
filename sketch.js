// VJ System - p5.js version
// Audio-reactive 3D visuals with boids, grids, and sine waves

let mic, fft;
let audioData = [];
let audioRange = 11;
let audioMax = 100;
let audioAmp = 40.0;
let audioIndex = 0.2;
let audioIndexAmp = audioIndex;
let audioIndexStep = 0.35;

// Color system - Royal and Navy Blue, White, Black scheme
// Original Red scheme (commented):
let clr1 = [
  [255, 255, 255],  // Pure White
  [242, 238, 233],  // Cream/Off-white
  [230, 240, 250],  // Very Light Blue
  [173, 196, 212],  // Dusty Blue (flowers)
  [211, 176, 188],  // Mauve Pink (flowers)
  [245, 225, 230],  // Light Blush Pink
  [255, 250, 245],  // Ivory White
  [66, 83, 107],    // Navy Blue (text)
  [188, 143, 143],  // Rose Gold/Dusty Rose
  [250, 250, 250]   // Off White
];


let clr1Len = 10;
let clr1Num = 260;
let clr1Cnt = -1;
let clr1Blk = Math.floor(clr1Num / clr1Len);
let clr2Num = 260;
let clr2Cnt = -1;
let clr2Blk = Math.floor(clr2Num / clr1Len);
let clr1A = [];
let clr1B = [];

// Visual elements
let boids = [];
let boidCh;
let whiteBoids = []; // Small white spheres
let grid;
let gridCh;
let sine;
let sineCh;

// Control variables
let sw = 1;
let bgcol, fgcol;
let str = false;
let hasBoidsRun = false;
let hasGridRun = false;
let hasSineRun = false;
let rx, ry, rz;
let rotCray = false;

// Global variables
let avx = 0.0;
let s = 10;
let WIDTH, HEIGHT, DIM, M;
let ds = 1.0; // Dynamic size multiplier based on audio

// Audio filtering simulation
let filteredSignal = [];
let filterBuffer = [];

// Debug variables
let showDebug = false;
let micLevel = 0;
let spectrumSum = 0;

// Text display variables
let textMessages = [
  "Celebrating the union of Nick & Tanya",
  "An evening to celebrate love",
  "Love, Laughter, and Happily Ever After"
];
let currentText = -1; // -1 means no text showing
let textOverlay;

function preload() {
  // No preload needed - using HTML overlay for text
}

function setup() {
  createCanvas(windowWidth, windowHeight, WEBGL);
  background(235)
  
  WIDTH = width;
  HEIGHT = height;
  DIM = Math.min(WIDTH, HEIGHT);
  M = DIM / 1000.0;
  
  // Create text overlay
  createTextOverlay();
  
  // Setup audio
  mic = new p5.AudioIn();
  fft = new p5.FFT(0.8, 512);
  fft.setInput(mic);
  
  // Initialize audio data arrays
  for (let i = 0; i < audioRange; i++) {
    audioData[i] = 0;
    filteredSignal[i] = 0;
    filterBuffer[i] = [];
  }
  
  // Initialize color tables
  setColourTables();
  
  bgcol = color(0, 0, 0);
  fgcol = color(255, 255, 255);
  
  // Initialize visual elements
  initializeBoids();
  initializeGrid();
  initializeSine();
  
  console.log("Setup complete. Press 'd' to toggle debug info.");
}

function draw() {
  WIDTH = width;
  HEIGHT = height;
  DIM = Math.min(WIDTH, HEIGHT);
  M = DIM / 1000.0;
  rectMode(CENTER);

  strokeWeight(0.1)
  
  // Draw white background only when text is visible
  if (currentText >= 0) {
    background(255);
  }
  
  // Lighting
  ambientLight(100);
  directionalLight(255, 255, 255, 0.5, 0.5, -1);
  
  // Audio analysis
  updateAudioData();
  updateFilteredSignal();
  
  // Map audio signal to dynamic size
  ds = map(filteredSignal[3], 0, 50, 0.5, 3.0);
  ds = constrain(ds, 0.3, 4.0); // Prevent elements from getting too small or large
  
  avx += filteredSignal[3] / 500.0;
  
  if (frameCount % 120 == 0) {
    s = 1 + abs(noise(frameCount * 10) * 10);
  }
  
  // Apply global rotation if enabled
  if (rotCray) {
    // rotateY(avx / 30.0);
    let scl = 1 + noise(frameCount / 100.0) * 1.0;
    // scale(scl);
  }
  
  // Render based on current mode
  renderCurrentMode();
  
  // Auto-switch modes based on audio
  if (filteredSignal[3] > 1 && frameCount % 300 == 0) {
    switchIt();
  }
  
  // Show debug info if enabled
  if (showDebug) {
    drawDebugInfo();
  }
}

function drawDebugInfo() {
  // Reset transformations for 2D debug overlay
  camera();
  // hint(DISABLE_DEPTH_TEST);
  
  // Debug background
  fill(0, 0, 0, 150);
  noStroke();
  rect(-width/2 + 10, -height/2 + 10, 300, 200);
  
  // Debug text
  fill(255);
  textSize(12);
  textAlign(LEFT);
  
  let yPos = -height/2 + 30;
  text("DEBUG INFO:", -width/2 + 20, yPos);
  yPos += 20;
  
  text("Mic Level: " + micLevel.toFixed(3), -width/2 + 20, yPos);
  yPos += 15;
  
  text("Spectrum Sum: " + spectrumSum.toFixed(1), -width/2 + 20, yPos);
  yPos += 15;
  
  text("Filtered[3]: " + filteredSignal[3].toFixed(3), -width/2 + 20, yPos);
  yPos += 15;
  
  text("AVX: " + avx.toFixed(3), -width/2 + 20, yPos);
  yPos += 15;
  
  text("Dynamic Size: " + ds.toFixed(2), -width/2 + 20, yPos);
  yPos += 15;
  
  text("Mode: " + sw, -width/2 + 20, yPos);
  yPos += 15;
  
  text("Boids: " + boids.length, -width/2 + 20, yPos);
  yPos += 15;
  
  text("White Boids: " + whiteBoids.length, -width/2 + 20, yPos);
  yPos += 15;
  
  text("Mic Started: " + (mic && mic.enabled), -width/2 + 20, yPos);
  
  // Audio bars
  for (let i = 0; i < audioRange && i < 10; i++) {
    let barHeight = map(filteredSignal[i], 0, 50, 0, 100);
    fill(255, 100, 100);
    rect(-width/2 + 20 + i * 25, -height/2 + 180, 20, -barHeight);
  }
  
  // hint(ENABLE_DEPTH_TEST);
}

function createTextOverlay() {
  // Create HTML element for text overlay
  textOverlay = createDiv('');
  textOverlay.id('textOverlay');
  textOverlay.style('position', 'fixed');
  textOverlay.style('top', '50%');
  textOverlay.style('left', '50%');
  textOverlay.style('transform', 'translate(-50%, -50%)');
  textOverlay.style('text-align', 'center');
  textOverlay.style('font-size', '64px');
  textOverlay.style('font-weight', '400');
  textOverlay.style('font-style', 'normal');
  textOverlay.style('color', 'rgb(66, 83, 107)'); // Navy blue
  textOverlay.style('text-shadow', 'none');
  textOverlay.style('opacity', '0');
  textOverlay.style('transition', 'opacity 0.8s ease, transform 0.8s ease');
  textOverlay.style('z-index', '1000');
  textOverlay.style('pointer-events', 'none');
  textOverlay.style('line-height', '1.0');
  textOverlay.style('white-space', 'nowrap');
  textOverlay.style('font-family', '"Rekalgera", sans-serif');
}

function showText(index) {
  if (index >= 0 && index < textMessages.length) {
    if (currentText === index) {
      // Hide current text
      hideText();
    } else {
      // Show new text
      currentText = index;
      textOverlay.html(textMessages[index]);
      textOverlay.style('opacity', '1');
      textOverlay.style('transform', 'translate(-50%, -50%) translateY(0)');
    }
  }
}

function hideText() {
  textOverlay.style('opacity', '0');
  textOverlay.style('transform', 'translate(-50%, -50%) translateY(30px)');
  currentText = -1;
}

function renderCurrentMode() {
  switch(sw) {
    case 0:
      renderMode0();
      break;
    case 1:
      renderMode1();
      break;
    case 2:
      renderMode2();
      break;
  }
}

function renderMode0() {
  if (!hasBoidsRun) {
    initializeBoids();
    initializeGrid();
    hasBoidsRun = true;
  }
  
  updateAndDisplayBoids();
  grid.update();
  grid.display();
}

function renderMode1() {
  if (!hasBoidsRun) {
    initializeBoids(30, height / 2);
    hasBoidsRun = true;
  }
  
  if (!hasSineRun) {
    initializeSine();
    hasSineRun = true;
  }
  
  sine.update();
  sine.display();
  updateAndDisplayBoids();
}

function renderMode2() {
  if (!hasBoidsRun) {
    initializeBoids(30, height / 2);
    initializeGrid();
    hasBoidsRun = true;
  }
  
  if (!hasSineRun) {
    initializeSine();
    hasSineRun = true;
  }
  
  sine.update();
  sine.display();
  grid.update();
  grid.display();
  updateAndDisplayBoids();
}

function updateAndDisplayBoids() {
  // Update and display regular boids
  for (let boid of boids) {
    boid.applyBehaviors(boids);
    boid.update();
    boid.display();
    boid.edges();
  }
  
  // Update and display white boids
  for (let whiteBoid of whiteBoids) {
    whiteBoid.applyBehaviors(whiteBoids);
    whiteBoid.update();
    whiteBoid.display();
    whiteBoid.edges();
  }
}

function initializeBoids(count = null, yPos = null) {
  boids = [];
  boidCh = Math.floor(random(0, 3));
  let boidCount = count || Math.floor(random(100, 300));
  rx = random() < 0.5;
  ry = random() < 0.5;
  rz = random() < 0.5;
  
  for (let i = 0; i < boidCount; i++) {
    let x = random(-width/2, width/2);
    let y = yPos !== null ? yPos - height/2 : random(-height/2, height/2);
    let z = random(-1000, 1000);
    boids.push(new Boid(x, y, z));
  }
  
  // Initialize white sphere boids
  whiteBoids = [];
  let whiteBoidCount = Math.floor(random(10, 50)); // Fewer white boids
  for (let i = 0; i < whiteBoidCount; i++) {
    let x = random(-width/2, width/2);
    // let y = yPos !== null ? yPos - height/8 : random(-height/2, height/2);
    let y = random(-height/2, height/2);
    let z = random(-1000, 1000);
    whiteBoids.push(new WhiteBoid(x, y, z));
  }
}

function initializeGrid() {
  gridCh = Math.floor(random(0, 3));
  grid = new Grid();
}

function initializeSine() {
  sineCh = Math.floor(random(0, 3));
  sine = new Sine();
}

function updateAudioData() {
  // Get microphone level
  micLevel = mic ? mic.getLevel() : 0;
  
  // Get spectrum analysis
  let spectrum = fft.analyze();
  spectrumSum = 0;
  
  // Calculate spectrum sum for debugging
  for (let i = 0; i < spectrum.length; i++) {
    spectrumSum += spectrum[i];
  }
  
  audioIndexAmp = audioIndex;
  
  // Process audio bands
  for (let i = 0; i < audioRange && i < spectrum.length; i++) {
    // Use different frequency ranges for each band
    let startBin = Math.floor(i * spectrum.length / audioRange);
    let endBin = Math.floor((i + 1) * spectrum.length / audioRange);
    
    // Average the spectrum values in this range
    let sum = 0;
    for (let j = startBin; j < endBin; j++) {
      sum += spectrum[j];
    }
    let avgSpectrum = sum / (endBin - startBin);
    
    // Apply scaling
    let tempIndexAvg = (avgSpectrum / 255.0 * audioAmp) * audioIndexAmp;
    let tempIndexCon = constrain(tempIndexAvg, 0, audioMax);
    audioData[i] = tempIndexCon;
    audioIndexAmp += audioIndexStep;
  }
  
  // Boost the signal if it's too quiet
  for (let i = 0; i < audioRange; i++) {
    audioData[i] *= 2.0; // Increase sensitivity
  }
}

function updateFilteredSignal() {
  // Simple moving average filter simulation
  for (let i = 0; i < audioRange; i++) {
    if (!filterBuffer[i]) filterBuffer[i] = [];
    filterBuffer[i].push(audioData[i]);
    if (filterBuffer[i].length > 5) { // Shorter buffer for more responsiveness
      filterBuffer[i].shift();
    }
    
    let sum = filterBuffer[i].reduce((a, b) => a + b, 0);
    filteredSignal[i] = sum / filterBuffer[i].length;
  }
}

function switchIt() {
  strobe();
  hasBoidsRun = false;
  hasGridRun = false;
  hasSineRun = false;
  sw = Math.floor(random(0, 3));
}

function strobe() {
  str = !str;
  if (str) {
    bgcol = color(0);
    fgcol = color(255);
  } else {
    bgcol = color(255);
    fgcol = color(0);
  }
}

function setColourTables() {
  clr1A = [];
  clr1B = [];
  
  for (let i = 0; i < clr1Num; i++) {
    if (i % clr1Blk == 0) clr1Cnt = (clr1Cnt + 1) % clr1Len;
    let c1 = color(clr1[clr1Cnt][0], clr1[clr1Cnt][1], clr1[clr1Cnt][2]);
    let c2 = color(clr1[(clr1Cnt + 1) % clr1Len][0], clr1[(clr1Cnt + 1) % clr1Len][1], clr1[(clr1Cnt + 1) % clr1Len][2]);
    clr1A[i] = lerpColor(c1, c2, map(i, clr1Cnt * clr1Blk, (clr1Cnt + 1) * clr1Blk, 0.0, 1.0));
  }
  
  for (let i = 0; i < clr2Num; i++) {
    if (i % clr2Blk == 0) clr2Cnt = (clr2Cnt + 1) % clr1Len;
    let c1 = color(clr1[clr2Cnt][0], clr1[clr2Cnt][1], clr1[clr2Cnt][2]);
    let c2 = color(clr1[(clr2Cnt + 1) % clr1Len][0], clr1[(clr2Cnt + 1) % clr1Len][1], clr1[(clr2Cnt + 1) % clr1Len][2]);
    clr1B[i] = lerpColor(c1, c2, map(i, clr2Cnt * clr2Blk, (clr2Cnt + 1) * clr2Blk, 0.0, 1.0));
  }
}

function getRandomChoice(choices) {
  if (choices.length > 0) {
    let randomIndex = Math.floor(random(choices.length));
    return choices[randomIndex];
  }
  return 0.0;
}

function keyPressed() {
  if (key === ' ') {
    strobe();
  }
  if (key === 'a') {
    switchIt();
  }
  if (key === 'r') {
    rotCray = !rotCray;
  }
  if (key === 'd') {
    showDebug = !showDebug;
    console.log("Debug mode:", showDebug ? "ON" : "OFF");
    
    // Toggle HTML info boxes visibility
    let controlsDiv = document.getElementById('controls');
    let infoDiv = document.getElementById('info');
    if (controlsDiv && infoDiv) {
      if (showDebug) {
        controlsDiv.style.display = 'block';
        infoDiv.style.display = 'block';
      } else {
        controlsDiv.style.display = 'none';
        infoDiv.style.display = 'none';
      }
    }
  }
  if (key === 'm') {
    // Manual start microphone
    if (mic && !mic.enabled) {
      mic.start();
      console.log("Microphone started manually");
    }
  }
  
  // Text display keys (1-5)
  if (key === '1') {
    showText(0);
  }
  if (key === '2') {
    showText(1);
  }
  if (key === '3') {
    showText(2);
  }
  if (key === '4') {
    showText(3);
  }
  if (key === '5') {
    showText(4);
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
} 