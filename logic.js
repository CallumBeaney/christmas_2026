// Perspective scales with rendered image height so 3D depth stays consistent
// across viewports while keeping the skull centered and aligned to the
// bottom-left to top-right diagonal.
const DISTORTED = {
  perspective: 2.7,
  rx: 85.5,
  ry: -4,
  diagonalFill: 0.74,
  skullWidthRatio: 0.62,
};

const CONFIG = {
  clickDuration: 6,
  pauseDuration: 1.4,
  startDelay: 0.50,
  clickEasing: 'cubic-bezier(0.65, 0, 0.35, 1)',
  touchClickEasing: 'cubic-bezier(0.6, 0, 0.35, 1)',
};

const container = document.querySelector('.image-container');
const image = document.querySelector('.holbein');
const message = document.querySelector('.message');

const view = {
  distorted: true,
  ready: false,
  started: false,
  isAnimating: false,
  isTouch: false,
  fallbackTimer: null,
  pauseTimer: null,
};

function updatePerspective() {
  const size = image.offsetHeight;
  if (!size) return;
  container.style.perspective = `${DISTORTED.perspective * size}px`;
}

function getDistortedPose() {
  const imgW = image.offsetWidth;
  const innerW = Math.max(1, container.clientWidth - 40);
  const innerH = Math.max(1, container.clientHeight - 40);
  const diagLen = Math.hypot(innerW, innerH);
  const diagDeg = (-Math.atan2(innerH, innerW) * 180) / Math.PI;
  const scale = imgW ? (diagLen * DISTORTED.diagonalFill) / (imgW * DISTORTED.skullWidthRatio) : 2;

  return {
    scale,
    // Compensate for ry tilt so the long axis points directly at the corners.
    rz: diagDeg - DISTORTED.ry,
    rx: DISTORTED.rx,
    ry: DISTORTED.ry,
  };
}

function getTransform(distorted) {
  if (!distorted) {
    return 'scale(1) rotateZ(0deg) rotateX(0deg) rotateY(0deg)';
  }
  const { scale, rz, rx, ry } = getDistortedPose();
  return `scale(${scale.toFixed(4)}) rotateZ(${rz.toFixed(2)}deg) rotateX(${rx}deg) rotateY(${ry}deg)`;
}

function applyTransform(duration = 0, easing = CONFIG.clickEasing) {
  updatePerspective();
  image.style.transition = duration ? `transform ${duration}s ${easing}` : 'none';
  image.style.transform = getTransform(view.distorted);
}

function stepAnimation() {
  if (view.isAnimating) return;

  view.isAnimating = true;
  view.distorted = !view.distorted;

  const easing = view.isTouch ? CONFIG.touchClickEasing : CONFIG.clickEasing;
  applyTransform(CONFIG.clickDuration, easing);

  view.fallbackTimer = setTimeout(finishAnimation, CONFIG.clickDuration * 1000 + 150);
}

function finishAnimation() {
  if (!view.isAnimating) return;
  view.isAnimating = false;
  if (view.fallbackTimer !== null) {
    clearTimeout(view.fallbackTimer);
    view.fallbackTimer = null;
  }

  if (view.started) {
    view.pauseTimer = setTimeout(() => {
      view.pauseTimer = null;
      stepAnimation();
    }, CONFIG.pauseDuration * 1000);
  }
}

function handlePointerDown(event) {
  view.isTouch = event.pointerType === 'touch';
}

function handleClick() {
  if (!view.ready || view.started || view.isAnimating) return;

  view.started = true;
  container.classList.add('started');
  message.classList.add('hidden');
  view.pauseTimer = setTimeout(() => {
    view.pauseTimer = null;
    stepAnimation();
  }, CONFIG.startDelay * 1000);
}

function handleResize() {
  updatePerspective();
  if (!view.isAnimating && view.distorted) {
    applyTransform(0);
  }
}

image.addEventListener('transitionend', event => {
  if (event.target === image && event.propertyName === 'transform') {
    finishAnimation();
  }
});

image.addEventListener('transitioncancel', event => {
  if (event.target === image && event.propertyName === 'transform') {
    finishAnimation();
  }
});

function waitForImageLoad() {
  if (image.complete && image.naturalWidth > 0) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    image.addEventListener('load', resolve, { once: true });
    image.addEventListener('error', reject, { once: true });
  });
}

function markReady() {
  if (view.ready) return;
  view.ready = true;
  container.classList.add('ready');
}

waitForImageLoad()
  .then(() => (image.decode ? image.decode().catch(() => {}) : undefined))
  .then(() => {
    updatePerspective();
    if (!view.isAnimating) applyTransform(0);
    requestAnimationFrame(() => {
      void container.offsetWidth;
      container.classList.add('loaded');
      message.classList.add('loaded');

      const onFadeIn = event => {
        if (event.target === container && event.propertyName === 'opacity') {
          container.removeEventListener('transitionend', onFadeIn);
          markReady();
        }
      };
      container.addEventListener('transitionend', onFadeIn);
      setTimeout(() => {
        container.removeEventListener('transitionend', onFadeIn);
        markReady();
      }, 500);
    });
  })
  .catch(() => {});

window.addEventListener('resize', handleResize);
window.addEventListener('pointerdown', handlePointerDown);
document.addEventListener('click', handleClick);
image.addEventListener('load', handleResize);

applyTransform(0);
