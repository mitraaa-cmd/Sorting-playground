// Barbie Sort Lab - Visualizer logic
(function() {
  const barsContainer = document.getElementById('bars');
  const sizeInput = document.getElementById('size');
  const sizeLabel = document.getElementById('sizeLabel');
  const speedInput = document.getElementById('speed');
  const speedLabel = document.getElementById('speedLabel');
  const shuffleBtn = document.getElementById('generate');
  const sortBtn = document.getElementById('sort');
  const sidebar = document.getElementById('sidebar');
  const hamburger = document.getElementById('hamburger');
  const algoTitle = document.getElementById('algoTitle');
  const algoDesc = document.getElementById('algoDesc');
  const algoComplex = document.getElementById('algoComplex');
  const algoC = document.getElementById('algoC');
  const openSorting = document.getElementById('openSorting');
  const algoPanel = document.querySelector('.algo-panel');
  const homeIntro = document.getElementById('homeIntro');

  const state = {
    array: [],
    running: false,
  };

  function randomArray(n) {
    const arr = [];
    for (let i = 0; i < n; i++) {
      arr.push(Math.floor(Math.random() * 98) + 2);
    }
    return arr;
  }

  function renderBars(arr) {
    if (!barsContainer) return;
    barsContainer.innerHTML = '';
    barsContainer.style.gridTemplateColumns = `repeat(${arr.length}, 1fr)`;
    const speed = Number(speedInput?.value || 70);
    document.documentElement.style.setProperty('--speed', String(Math.max(0.2, speed / 70)));
    const max = Math.max(...arr);
    arr.forEach((val, idx) => {
      const bar = document.createElement('div');
      bar.className = 'bar';
      bar.style.height = `${(val / max) * 100}%`;
      bar.dataset.index = String(idx);
      const label = document.createElement('div');
      label.className = 'bar-label';
      label.textContent = String(val);
      bar.appendChild(label);
      barsContainer.appendChild(bar);
    });
  }

  function setBarClass(i, cls, add = true) {
    // Accept either numeric index or direct Element reference for robustness.
    // This ensures classes (pivot/compare/etc.) stay attached to the correct DOM node
    // even when animateSwap reorders nodes.
    let bar = null;
    if (typeof i === 'number' || /^\d+$/.test(String(i))) {
      bar = barsContainer?.children[Number(i)];
    } else if (i && i.nodeType === 1) { // Element node passed directly
      bar = i;
    }
    if (!bar) return;
    if (add) bar.classList.add(cls); else bar.classList.remove(cls);
  }

  function swap(arr, i, j) {
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }

  function wait(ms) {
    return new Promise(r => setTimeout(r, ms));
  }

  function currentDelay() {
    const speed = Number(speedInput?.value || 70); // 1..200
    // Map slider to delay in ms: 1 -> ~1200ms (slow), 200 -> ~20ms (fast)
    const maxDelay = 1200;
    const minDelay = 20;
    const t = (speed - 1) / (200 - 1); // 0..1
    const delay = maxDelay * (1 - t) + minDelay * t; // linear map
    return Math.round(delay);
  }

  function updateSpeedLabel() {
    if (!speedLabel) return;
    // Update the visible speed label (ms) for accessibility/feedback
    speedLabel.textContent = `${currentDelay()} ms`;
    // IMPORTANT: update the CSS animation-speed variable here so changing the slider
    // only affects timing (transitions/delays) and does NOT re-render or reorder bars.
    // This avoids any visual reflow that previously occurred when renderBars() was called.
    const speed = Number(speedInput?.value || 70);
    // match the same mapping used inside renderBars previously
    document.documentElement.style.setProperty('--speed', String(Math.max(0.2, speed / 70)));
  }

  function updateBarIndices() {
    if (!barsContainer) return;
    Array.from(barsContainer.children).forEach((el, idx) => {
      el.dataset.index = String(idx);
      const label = el.querySelector('.bar-label');
      if (label && state.array && state.array[idx] !== undefined) {
        label.textContent = String(state.array[idx]);
      }
    });
  }
  
  async function animateSwap(i, j) {
    // Visual FLIP animation: bars slide to their new positions
    const parent = barsContainer;
    const a = parent.children[i];
    const b = parent.children[j];
    if (!a || !b) return;

    // Add swap class directly to the elements (indices may change after DOM moves)
    a.classList.add('swap');
    b.classList.add('swap');

    // Record starting rects
    const aFirst = a.getBoundingClientRect();
    const bFirst = b.getBoundingClientRect();

    // Perform a stable swap of the two nodes without disturbing other nodes' relative order
    // Save reference to a's next sibling (may be null)
    const aNext = a.nextSibling === b ? b.nextSibling : a.nextSibling;
    parent.insertBefore(b, a);
    parent.insertBefore(a, aNext);

    // Record ending rects
    const aLast = a.getBoundingClientRect();
    const bLast = b.getBoundingClientRect();

    // Compute transforms to animate from old -> new
    const aDx = aFirst.left - aLast.left;
    const aDy = aFirst.top - aLast.top;
    const bDx = bFirst.left - bLast.left;
    const bDy = bFirst.top - bLast.top;

    // Apply inverse transform so elements appear in old position
    a.style.transform = `translate(${aDx}px, ${aDy}px)`;
    b.style.transform = `translate(${bDx}px, ${bDy}px)`;

    // Force reflow then play transition to identity transform
    void a.offsetWidth; // eslint-disable-line no-unused-expressions
    const duration = Math.max(120, currentDelay() + 80);
    a.style.transition = `transform ${duration}ms ease`;
    b.style.transition = `transform ${duration}ms ease`;
    a.style.transform = '';
    b.style.transform = '';

    await wait(duration + 20);

    // Cleanup styles and classes
    a.style.transition = '';
    b.style.transition = '';
    a.style.transform = '';
    b.style.transform = '';
    a.classList.remove('swap');
    b.classList.remove('swap');

    // Keep DOM bar metadata in sync with state.array after the swap
    updateBarIndices();
  }

  async function markCompare(i, j) {
    setBarClass(i, 'compare', true);
    setBarClass(j, 'compare', true);
    await wait(currentDelay());
    setBarClass(i, 'compare', false);
    setBarClass(j, 'compare', false);
  }

  function markSorted(indices) {
    indices.forEach(i => setBarClass(i, 'sorted', true));
  }

  function clearSorted() {
    Array.from(barsContainer.children).forEach(el => el.classList.remove('sorted'));
  }

  // Sorting algorithms (async for step animation)
  async function selectionSort(arr) {
    const n = arr.length;
    for (let i = 0; i < n - 1; i++) {
      let min = i;
      for (let j = i + 1; j < n; j++) {
        await markCompare(min, j);
        if (arr[j] < arr[min]) min = j;
      }
      if (min !== i) {
        swap(arr, i, min);
        await animateSwap(i, min);
      }
      setBarClass(i, 'sorted', true);
    }
    setBarClass(n - 1, 'sorted', true);
  }

  async function insertionSort(arr) {
    // Implement insertion as repeated adjacent swaps so DOM and labels stay consistent
    const n = arr.length;
    for (let i = 1; i < n; i++) {
      let j = i - 1;
      while (j >= 0) {
        await markCompare(j, j + 1);
        if (arr[j] > arr[j + 1]) {
          swap(arr, j, j + 1);
          await animateSwap(j, j + 1);
          j--;
        } else break;
      }
    }
    markSorted([...Array(n).keys()]);
  }

  async function bubbleSort(arr) {
    const n = arr.length;
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < n - i - 1; j++) {
        await markCompare(j, j + 1);
        if (arr[j] > arr[j + 1]) {
          swap(arr, j, j + 1);
          await animateSwap(j, j + 1);
        }
      }
      setBarClass(n - i - 1, 'sorted', true);
    }
    setBarClass(0, 'sorted', true);
  }

  async function mergeSort(arr) {
    const aux = arr.slice();
    async function merge(lo, mid, hi) {
      let i = lo, j = mid + 1, k = lo;
      while (i <= mid && j <= hi) {
        await markCompare(i, j);
        if (arr[i] <= arr[j]) {
          aux[k++] = arr[i++];
        } else {
          aux[k++] = arr[j++];
        }
      }
      while (i <= mid) aux[k++] = arr[i++];
      while (j <= hi) aux[k++] = arr[j++];

      for (let t = lo; t <= hi; t++) {
        arr[t] = aux[t];
        const max = Math.max(...arr);
        const h = `${(arr[t] / max) * 100}%`;
        const bar = barsContainer.children[t];
        if (bar) {
          setBarClass(t, 'merged', true);
          // update height and label to keep DOM in sync with array values
          bar.style.height = h;
          const lbl = bar.querySelector('.bar-label');
          if (lbl) lbl.textContent = String(arr[t]);
          await wait(currentDelay());
          setBarClass(t, 'merged', false);
        }
      }
      // Ensure indices/labels are correct for the whole container after the merged segment
      updateBarIndices();
    }

    async function sort(lo, hi) {
      if (lo >= hi) return;
      const mid = Math.floor((lo + hi) / 2);
      await sort(lo, mid);
      await sort(mid + 1, hi);
      await merge(lo, mid, hi);
    }

    await sort(0, arr.length - 1);
    markSorted([...Array(arr.length).keys()]);
  }

  async function quickSort(arr) {
    async function partition(lo, hi) {
      const pivot = arr[hi];
      // mark the pivot using the DOM element reference so the class remains with that element
      // even if nodes are reordered during animateSwap
      const pivotEl = barsContainer?.children[hi];
      if (pivotEl) setBarClass(pivotEl, 'pivot', true);
      let i = lo;
      for (let j = lo; j < hi; j++) {
        await markCompare(j, hi);
        if (arr[j] < pivot) {
          if (i !== j) {
            swap(arr, i, j);
            await animateSwap(i, j);
            // animateSwap updates indices, but ensure labels/indices are synced
            updateBarIndices();
          }
          i++;
        }
      }
      swap(arr, i, hi);
      await animateSwap(i, hi);
      updateBarIndices();
      // remove pivot class from the original element reference (pivotEl) if available
      // otherwise remove from the final pivot index (i)
      if (pivotEl) setBarClass(pivotEl, 'pivot', false);
      else setBarClass(i, 'pivot', false);
      return i;
    }

    async function sort(lo, hi) {
      if (lo >= hi) {
        if (lo === hi) setBarClass(lo, 'sorted', true);
        return;
      }
      const p = await partition(lo, hi);
      setBarClass(p, 'sorted', true);
      await sort(lo, p - 1);
      await sort(p + 1, hi);
    }

    await sort(0, arr.length - 1);
    markSorted([...Array(arr.length).keys()]);
  }

  const algorithms = { selection: selectionSort, insertion: insertionSort, bubble: bubbleSort, merge: mergeSort, quick: quickSort };

  const algoInfo = {
    bubble: {
      title: 'Bubble Sort',
      desc: 'Bubble repeatedly steps through the list, compares adjacent pairs and swaps them if out of order, pushing larger elements to the end.',
      complex: ['Best: O(n)', 'Average: O(n²)', 'Worst: O(n²)', 'Space: O(1)'],
      c: `void bubble(int a[], int n){\n  for(int i=0;i<n-1;i++){\n    for(int j=0;j<n-i-1;j++){\n      if(a[j]>a[j+1]){\n        int t=a[j]; a[j]=a[j+1]; a[j+1]=t;\n      }\n    }\n  }\n}`
    },
    insertion: {
      title: 'Insertion Sort',
      desc: 'Builds a sorted section by inserting each element into its correct position among previously sorted elements.',
      complex: ['Best: O(n)', 'Average: O(n²)', 'Worst: O(n²)', 'Space: O(1)'],
      c: `void insertion(int a[], int n){\n  for(int i=1;i<n;i++){\n    int key=a[i], j=i-1;\n    while(j>=0 && a[j]>key){ a[j+1]=a[j]; j--; }\n    a[j+1]=key;\n  }\n}`
    },
    selection: {
      title: 'Selection Sort',
      desc: 'Selects the minimum element and places it at the beginning, repeating for the unsorted portion.',
      complex: ['Best: O(n²)', 'Average: O(n²)', 'Worst: O(n²)', 'Space: O(1)'],
      c: `void selection(int a[], int n){\n  for(int i=0;i<n-1;i++){\n    int m=i;\n    for(int j=i+1;j<n;j++) if(a[j]<a[m]) m=j;\n    int t=a[i]; a[i]=a[m]; a[m]=t;\n  }\n}`
    },
    merge: {
      title: 'Merge Sort',
      desc: 'Divide and conquer: recursively split the array and merge sorted halves.',
      complex: ['Best: O(n log n)', 'Average: O(n log n)', 'Worst: O(n log n)', 'Space: O(n)'],
      c: `void merge(int a[], int l, int m, int r){\n  int n1=m-l+1, n2=r-m;\n  int L[n1], R[n2];\n  for(int i=0;i<n1;i++) L[i]=a[l+i];\n  for(int j=0;j<n2;j++) R[j]=a[m+1+j];\n  int i=0,j=0,k=l;\n  while(i<n1 && j<n2){ a[k++]=(L[i]<=R[j])?L[i++]:R[j++]; }\n  while(i<n1) a[k++]=L[i++];\n  while(j<n2) a[k++]=R[j++];\n}\nvoid mergeSort(int a[], int l, int r){\n  if(l<r){ int m=l+(r-l)/2;\n    mergeSort(a,l,m); mergeSort(a,m+1,r); merge(a,l,m,r); }\n}`
    },
    quick: {
      title: 'Quick Sort',
      desc: 'Partition the array around a pivot, then recursively sort the partitions.',
      complex: ['Best: O(n log n)', 'Average: O(n log n)', 'Worst: O(n²)', 'Space: O(log n)'],
      c: `int part(int a[], int l, int r){\n  int p=a[r], i=l;\n  for(int j=l;j<r;j++){ if(a[j]<p){ int t=a[i]; a[i]=a[j]; a[j]=t; i++; } }\n  int t=a[i]; a[i]=a[r]; a[r]=t; return i;\n}\nvoid quick(int a[], int l, int r){\n  if(l<r){ int p=part(a,l,r); quick(a,l,p-1); quick(a,p+1,r); }\n}`
    }
  };

  let currentAlgoKey = 'bubble';

  function loadAlgo(key) {
    const info = algoInfo[key];
    if (!info) return;
    algoTitle && (algoTitle.textContent = info.title);
    algoDesc && (algoDesc.textContent = info.desc);
    if (algoComplex) algoComplex.innerHTML = info.complex.map(x => `<li>${x}</li>`).join('');
    if (algoC) algoC.textContent = info.c;
    currentAlgoKey = key;
    document.querySelectorAll('.nav-item').forEach(btn => btn.classList.toggle('active', btn.getAttribute('data-algo') === key));
  }

  function setLoading(on) { /* spinner removed - keep function no-op to avoid code churn */ }

  async function runSort() {
    if (state.running) return;
    state.running = true; sortBtn.disabled = true; shuffleBtn.disabled = true;
    try {
      clearSorted();
      const arr = state.array;
      const fn = algorithms[currentAlgoKey];
      await fn(arr);

      // Final visual sync:
      // After the algorithm finishes, force a bars-only re-render so heights and labels
      // match the final array values and the tallest bar reflects the highest number.
      // This fixes the issue where visuals only corrected after touching the speed slider.
      renderBars(state.array);
      updateBarIndices();
    } finally {
      state.running = false; sortBtn.disabled = false; shuffleBtn.disabled = false;
    }
  }

  function reshuffle() {
    if (state.running) return;
    state.array = randomArray(Number(sizeInput?.value || 40));
    renderBars(state.array);
    clearSorted();
  }

  function updateSizeLabel() {
    if (!sizeLabel || !sizeInput) return;
    sizeLabel.textContent = String(sizeInput.value);
  }

  function initTheme() { /* dark theme default */ }

  function init() {
    // Always init theme for both pages
    initTheme();
    // If no bars container (About page), stop here
    if (!barsContainer) return;

    // Sidebar toggle
    hamburger?.addEventListener('click', () => {
      document.body.classList.toggle('sidebar-open');
    });
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-algo');
        if (key === 'home') {
          // Show home, hide viz and controls
          homeIntro?.classList.remove('hidden');
          algoPanel?.classList.add('hidden');
          const infoFooter = document.getElementById('infoFooter');
          infoFooter?.classList.remove('hidden');
          document.body.classList.remove('sidebar-open');
          return;
        }
        if (key) loadAlgo(key);
        homeIntro?.classList.add('hidden');
        algoPanel?.classList.remove('hidden');
        document.body.classList.remove('sidebar-open');
      });
    });
    loadAlgo(currentAlgoKey);
    openSorting?.addEventListener('click', () => {
      document.body.classList.add('sidebar-open');
      // reveal viz container; controls live inside
      algoPanel?.classList.remove('hidden');
      homeIntro?.classList.add('hidden');
      const infoFooter = document.getElementById('infoFooter');
      infoFooter?.classList.add('hidden');
    });
    sizeInput?.addEventListener('input', () => { updateSizeLabel(); reshuffle(); });
    // On speed change: ONLY update timing-related variables and UI label.
    // DO NOT call renderBars() here — that caused the visual "rearrange" bug.
    speedInput?.addEventListener('input', () => { updateSpeedLabel(); });
    shuffleBtn?.addEventListener('click', reshuffle);
    sortBtn?.addEventListener('click', runSort);
    updateSpeedLabel();
    updateSizeLabel();
    reshuffle();
  }

  document.addEventListener('DOMContentLoaded', init);
})();


