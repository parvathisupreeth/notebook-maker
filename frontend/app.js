// UI Constants and Configs
const API_MODELS = {
    gemini: [
        { value: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash (Fast & Free)' },
        { value: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro (Detailed)' },
        { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash (Newest)' }
    ],
    openai: [
        { value: 'gpt-4o-mini', label: 'GPT-4o Mini (Cost-Effective)' },
        { value: 'gpt-4o', label: 'GPT-4o (High Quality)' }
    ]
};

// Global State
let zoomLevel = 100;
let isDoublePage = true;
let generatedNotesData = null;

// DOM Elements
const enableAiCheckbox = document.getElementById('enable-ai');
const aiSettingsContainer = document.getElementById('ai-settings-container');
const heuristicNotice = document.getElementById('heuristic-notice');

const apiProviderSelect = document.getElementById('api-provider');
const apiModelSelect = document.getElementById('api-model');
const apiKeyInput = document.getElementById('api-key');
const toggleKeyBtn = document.getElementById('toggle-key-visibility');

const btnGenerate = document.getElementById('btn-generate');
const btnExportPdf = document.getElementById('btn-export-pdf');
const btnExportPng = document.getElementById('btn-export-png');
const notebookCanvas = document.getElementById('notebook-canvas');
const pageCountBadge = document.getElementById('page-count-badge');
const viewLayoutToggle = document.getElementById('view-layout-toggle');
const zoomInBtn = document.getElementById('zoom-in');
const zoomOutBtn = document.getElementById('zoom-out');
const zoomLevelText = document.getElementById('zoom-level');

const youtubeUrlInput = document.getElementById('youtube-url');
const customTextArea = document.getElementById('custom-text');
const pdfFileInput = document.getElementById('pdf-file');
const pdfFileLabel = document.getElementById('pdf-file-label');

const generationStatus = document.getElementById('generation-status');
const stepTranscript = document.getElementById('step-transcript');
const stepAI = document.getElementById('step-ai');
const stepRender = document.getElementById('step-render');

/* ==========================================
   INITIALIZATION
   ========================================== */
document.addEventListener('DOMContentLoaded', () => {
    // Populate API models
    updateModelOptions();
    apiProviderSelect.addEventListener('change', updateModelOptions);
    
    // Load saved API key from localStorage
    const savedKey = localStorage.getItem('study_notes_api_key');
    if (savedKey) {
        apiKeyInput.value = savedKey;
    }
    
    // Load saved AI toggle state
    const savedAiState = localStorage.getItem('study_notes_enable_ai') === 'true';
    enableAiCheckbox.checked = savedAiState;
    toggleAiSettingsVisibility();
    
    // Save API key on change
    apiKeyInput.addEventListener('input', () => {
        localStorage.setItem('study_notes_api_key', apiKeyInput.value.trim());
    });
    
    // Save AI Toggle on change
    enableAiCheckbox.addEventListener('change', () => {
        localStorage.setItem('study_notes_enable_ai', enableAiCheckbox.checked);
        toggleAiSettingsVisibility();
    });
    
    // Toggle password visibility
    toggleKeyBtn.addEventListener('click', () => {
        const type = apiKeyInput.getAttribute('type') === 'password' ? 'text' : 'password';
        apiKeyInput.setAttribute('type', type);
        toggleKeyBtn.querySelector('i').className = type === 'password' ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
    });
    
    // PDF upload listener to update label
    pdfFileInput.addEventListener('change', () => {
        if (pdfFileInput.files && pdfFileInput.files[0]) {
            pdfFileLabel.innerHTML = `<i class="fa-solid fa-file-circle-check" style="font-size: 28px; color: var(--accent-success);"></i><span style="color:#ffffff;">${escapeHTML(pdfFileInput.files[0].name)}</span>`;
        } else {
            pdfFileLabel.innerHTML = `<i class="fa-solid fa-cloud-arrow-up" style="font-size: 28px; color: var(--accent-primary);"></i><span>Click to choose a PDF file</span>`;
        }
    });
    
    // Tabs toggle
    const tabButtons = document.querySelectorAll('.tab-btn');
    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            tabButtons.forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
            
            btn.classList.add('active');
            const paneId = btn.getAttribute('data-tab');
            document.getElementById(paneId).classList.add('active');
        });
    });
    
    // Controls Setup
    zoomInBtn.addEventListener('click', () => changeZoom(10));
    zoomOutBtn.addEventListener('click', () => changeZoom(-10));
    viewLayoutToggle.addEventListener('click', toggleLayout);
    btnGenerate.addEventListener('click', startGeneration);
    btnExportPdf.addEventListener('click', exportToPDF);
    btnExportPng.addEventListener('click', exportToPNG);
});

// Toggle AI configurations display
function toggleAiSettingsVisibility() {
    if (enableAiCheckbox.checked) {
        aiSettingsContainer.style.display = 'flex';
        heuristicNotice.style.display = 'none';
    } else {
        aiSettingsContainer.style.display = 'none';
        heuristicNotice.style.display = 'block';
    }
}

// Update Model options dynamically
function updateModelOptions() {
    const provider = apiProviderSelect.value;
    apiModelSelect.innerHTML = '';
    
    API_MODELS[provider].forEach(model => {
        const opt = document.createElement('option');
        opt.value = model.value;
        opt.textContent = model.label;
        apiModelSelect.appendChild(opt);
    });
}

// Zoom Canvas
function changeZoom(amount) {
    zoomLevel = Math.max(50, Math.min(150, zoomLevel + amount));
    zoomLevelText.textContent = `${zoomLevel}%`;
    notebookCanvas.style.transform = `scale(${zoomLevel / 100})`;
}

// Toggle layout Single/Double Page
function toggleLayout() {
    isDoublePage = !isDoublePage;
    
    if (isDoublePage) {
        notebookCanvas.className = 'notebook-layout double-page';
        viewLayoutToggle.innerHTML = '<i class="fa-solid fa-book-open"></i> <span>Double Page</span>';
    } else {
        notebookCanvas.className = 'notebook-layout single-page';
        viewLayoutToggle.innerHTML = '<i class="fa-solid fa-book"></i> <span>Single Page</span>';
    }
    
    // Re-render notes if data exists to group spreads properly
    if (generatedNotesData) {
        renderNotes(generatedNotesData);
    }
}

/* ==========================================
   HANDWRITING REALISM PARSERS
   ========================================== */

function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}

function highlightKeywords(text, highlights) {
    let escapedText = escapeHTML(text);
    if (!highlights || highlights.length === 0) return escapedText;
    
    const sorted = [...highlights].sort((a, b) => b.length - a.length);
    
    sorted.forEach(keyword => {
        if (!keyword.trim()) return;
        const escapedKeyword = keyword.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
        const regex = new RegExp(`(${escapedKeyword})`, 'gi');
        escapedText = escapedText.replace(regex, '<span class="highlighted-text">$1</span>');
    });
    
    return escapedText;
}

function applyHandwritingJitter(htmlContent) {
    const temp = document.createElement('div');
    temp.innerHTML = htmlContent;
    
    const enableJitter = document.getElementById('enable-jitter').checked;
    
    function walk(node) {
        if (node.nodeType === Node.TEXT_NODE) {
            const text = node.textContent;
            const tokens = text.split(/(\s+)/);
            const fragment = document.createDocumentFragment();
            
            tokens.forEach(token => {
                if (token.trim().length > 0) {
                    const span = document.createElement('span');
                    span.className = 'handwritten-word';
                    
                    if (enableJitter) {
                        const rot = (Math.random() * 1.4 - 0.7).toFixed(2);
                        const yTrans = (Math.random() * 1.8 - 0.9).toFixed(2);
                        span.style.transform = `rotate(${rot}deg) translateY(${yTrans}px)`;
                    }
                    
                    span.textContent = token;
                    fragment.appendChild(span);
                } else {
                    fragment.appendChild(document.createTextNode(token));
                }
            });
            node.parentNode.replaceChild(fragment, node);
        } else if (node.nodeType === Node.ELEMENT_NODE) {
            const children = Array.from(node.childNodes);
            children.forEach(child => walk(child));
        }
    }
    
    Array.from(temp.childNodes).forEach(child => walk(child));
    return temp.innerHTML;
}

function parseText(text, highlights) {
    const highlighted = highlightKeywords(text, highlights);
    return applyHandwritingJitter(highlighted);
}

/* ==========================================
   PAGINATION & RENDER ENGINE
   ========================================== */

function getNotebookStyleClasses() {
    const font = document.getElementById('handwriting-font').value;
    const ink = document.getElementById('ink-color').value;
    const spacing = document.getElementById('line-spacing').value;
    const size = document.getElementById('handwriting-size').value;
    
    return { font, ink, spacing, size };
}

function createPageElement(pageNum, styleSettings, isLeftPage) {
    const page = document.createElement('div');
    page.className = `notebook-page ${styleSettings.spacing} ${isLeftPage ? 'page-left' : 'page-right'}`;
    
    const drawLines = document.getElementById('draw-ruled-lines').checked;
    if (!drawLines) {
        page.style.setProperty('--ruled-lines-gradient', 'none');
    }
    
    const wrapper = document.createElement('div');
    wrapper.className = `page-content-wrapper ${styleSettings.font} ${styleSettings.ink} ${styleSettings.size}`;
    page.appendChild(wrapper);
    
    const numLabel = document.createElement('div');
    numLabel.style.position = 'absolute';
    numLabel.style.bottom = '20px';
    numLabel.style.fontSize = '12px';
    numLabel.style.opacity = '0.5';
    numLabel.style.fontFamily = 'monospace';
    
    if (isLeftPage) {
        numLabel.style.left = '80px';
    } else {
        numLabel.style.right = '50px';
    }
    numLabel.textContent = `Page ${pageNum}`;
    page.appendChild(numLabel);
    
    const drawDoodles = document.getElementById('add-doodles').checked;
    if (drawDoodles && pageNum > 1) {
        placeMarginDoodles(page, isLeftPage);
    }
    
    return page;
}

function placeMarginDoodles(pageElement, isLeftPage) {
    const doodles = ['star', 'lightbulb', 'checkmark', 'smiley', 'book', 'heart'];
    const count = Math.random() > 0.4 ? 2 : 1;
    const verticalZones = [
        { min: 120, max: 280 },
        { min: 450, max: 680 }
    ];
    
    for (let i = 0; i < count; i++) {
        const zone = verticalZones[i];
        const topPos = Math.floor(Math.random() * (zone.max - zone.min) + zone.min);
        const rotation = (Math.random() * 20 - 10).toFixed(1);
        
        const doodleName = doodles[Math.floor(Math.random() * doodles.length)];
        const doodleContainer = document.createElement('div');
        doodleContainer.className = 'margin-doodle-container';
        
        if (isLeftPage) {
            doodleContainer.style.left = `${Math.floor(Math.random() * 15 + 20)}px`;
        } else {
            doodleContainer.style.right = `${Math.floor(Math.random() * 15 + 15)}px`;
        }
        
        doodleContainer.style.top = `${topPos}px`;
        doodleContainer.style.transform = `rotate(${rotation}deg)`;
        doodleContainer.innerHTML = getDoodle(doodleName);
        
        pageElement.appendChild(doodleContainer);
    }
}

function renderNotes(data) {
    notebookCanvas.innerHTML = '';
    
    const styleSettings = getNotebookStyleClasses();
    let pageNum = 1;
    let isLeft = true;
    let currentSpread = null;
    
    function getNextPageContainer() {
        pageNum++;
        isLeft = !isLeft;
        
        const page = createPageElement(pageNum, styleSettings, isLeft);
        
        if (isDoublePage) {
            if (isLeft) {
                currentSpread = document.createElement('div');
                currentSpread.className = 'notebook-spread';
                currentSpread.style.display = 'flex';
                currentSpread.style.position = 'relative';
                notebookCanvas.appendChild(currentSpread);
                currentSpread.appendChild(page);
            } else {
                const spiral = document.createElement('div');
                spiral.className = 'spiral-binder';
                for (let r = 0; r < 12; r++) {
                    const ring = document.createElement('div');
                    ring.className = 'spiral-ring';
                    spiral.appendChild(ring);
                }
                currentSpread.appendChild(spiral);
                currentSpread.appendChild(page);
            }
        } else {
            notebookCanvas.appendChild(page);
        }
        
        return page.querySelector('.page-content-wrapper');
    }
    
    // FIRST PAGE (Title Page)
    const firstPage = createPageElement(pageNum, styleSettings, isLeft);
    if (isDoublePage) {
        currentSpread = document.createElement('div');
        currentSpread.className = 'notebook-spread';
        currentSpread.style.display = 'flex';
        currentSpread.style.position = 'relative';
        notebookCanvas.appendChild(currentSpread);
        currentSpread.appendChild(firstPage);
    } else {
        notebookCanvas.appendChild(firstPage);
    }
    
    let currentPageWrapper = firstPage.querySelector('.page-content-wrapper');
    
    const titleEl = document.createElement('h1');
    titleEl.className = 'page-chapter-title';
    titleEl.innerHTML = applyHandwritingJitter(escapeHTML(data.chapter_title));
    currentPageWrapper.appendChild(titleEl);
    
    const PAGE_HEIGHT_LIMIT = 720;
    
    data.sections.forEach(section => {
        const headingEl = document.createElement('h2');
        headingEl.className = 'page-heading';
        
        const headingText = escapeHTML(section.heading);
        const underlineType = Math.random() > 0.5 ? 'underline_wavy' : 'underline_double';
        headingEl.innerHTML = `<span class="underlined-text">${applyHandwritingJitter(headingText)}${getDoodle(underlineType)}</span>`;
        
        currentPageWrapper.appendChild(headingEl);
        if (currentPageWrapper.scrollHeight > PAGE_HEIGHT_LIMIT) {
            currentPageWrapper.removeChild(headingEl);
            currentPageWrapper = getNextPageContainer();
            currentPageWrapper.appendChild(headingEl);
        }
        
        let activeList = null;
        
        section.items.forEach(item => {
            let itemEl = null;
            
            if (item.type === 'bullet') {
                if (!activeList) {
                    activeList = document.createElement('ul');
                    activeList.className = 'notes-list';
                    currentPageWrapper.appendChild(activeList);
                }
                
                itemEl = document.createElement('li');
                itemEl.className = 'notes-bullet';
                itemEl.innerHTML = parseText(item.text, item.highlights);
                activeList.appendChild(itemEl);
                
            } else {
                activeList = null;
                
                if (item.type === 'definition' || item.type === 'theorem' || item.type === 'law') {
                    itemEl = document.createElement('div');
                    itemEl.className = `${item.type}-block`;
                    
                    const titleText = item.type.charAt(0).toUpperCase() + item.type.slice(1);
                    itemEl.innerHTML = `
                        <div class="${item.type}-block-title">${titleText}</div>
                        <div class="block-body">${parseText(item.text, item.highlights)}</div>
                    `;
                } 
                else if (item.type === 'callout') {
                    itemEl = document.createElement('div');
                    itemEl.className = `callout-box callout-${item.callout_type}`;
                    
                    let badgeText = '';
                    let icon = '';
                    switch (item.callout_type) {
                        case 'exam': icon = '⭐'; badgeText = 'Exam Important'; break;
                        case 'mistake': icon = '⚠'; badgeText = 'Common Mistake'; break;
                        case 'trick': icon = '💡'; badgeText = 'Memory Trick'; break;
                        case 'topic': icon = '🎯'; badgeText = 'Most Asked Topic'; break;
                        case 'revision': icon = '📌'; badgeText = 'Quick Revision'; break;
                        case 'weightage': icon = '🔥'; badgeText = 'High Weightage'; break;
                        default: icon = '📌'; badgeText = 'Callout';
                    }
                    
                    itemEl.innerHTML = `
                        <div class="callout-badge">${icon} ${badgeText}</div>
                        <div class="callout-content">${parseText(item.text, item.highlights)}</div>
                    `;
                } 
                else if (item.type === 'diagram' && item.diagram_data) {
                    itemEl = document.createElement('div');
                    itemEl.className = 'diagram-container';
                    
                    const d = item.diagram_data;
                    let nodesHtml = '';
                    
                    if (d.nodes && d.nodes.length > 0) {
                        d.nodes.forEach((node, idx) => {
                            nodesHtml += `<div class="diagram-node">${applyHandwritingJitter(escapeHTML(node))}</div>`;
                            
                            if (idx < d.nodes.length - 1) {
                                let labelStr = '';
                                if (d.edges) {
                                    const edge = d.edges.find(e => e.from === node || e.from === `Node ${idx+1}`);
                                    if (edge && edge.label) {
                                        labelStr = `<span style="font-size:11px; margin-top:-8px; font-weight:normal;">${escapeHTML(edge.label)}</span>`;
                                    }
                                }
                                nodesHtml += `
                                    <div class="diagram-arrow" style="display:flex; flex-direction:column; align-items:center;">
                                        ${getDoodle('arrow_right')}
                                        ${labelStr}
                                    </div>`;
                            }
                        });
                    }
                    
                    itemEl.innerHTML = `
                        <div class="diagram-title-label">Diagram: ${escapeHTML(d.title || item.text)}</div>
                        <div class="diagram-canvas">${nodesHtml}</div>
                    `;
                } 
                else if (item.type === 'table' && item.table_data) {
                    itemEl = document.createElement('div');
                    itemEl.className = 'handwritten-table-container';
                    
                    const t = item.table_data;
                    let headersHtml = '';
                    let rowsHtml = '';
                    
                    if (t.headers) {
                        t.headers.forEach(h => {
                            headersHtml += `<th>${applyHandwritingJitter(escapeHTML(h))}</th>`;
                        });
                    }
                    
                    if (t.rows) {
                        t.rows.forEach(row => {
                            let colsHtml = '';
                            row.forEach(col => {
                                colsHtml += `<td>${applyHandwritingJitter(escapeHTML(col))}</td>`;
                            });
                            rowsHtml += `<tr>${colsHtml}</tr>`;
                        });
                    }
                    
                    itemEl.innerHTML = `
                        <table class="handwritten-table">
                            <thead><tr>${headersHtml}</tr></thead>
                            <tbody>${rowsHtml}</tbody>
                        </table>
                    `;
                }
                
                currentPageWrapper.appendChild(itemEl);
            }
            
            if (currentPageWrapper.scrollHeight > PAGE_HEIGHT_LIMIT) {
                if (item.type === 'bullet' && activeList) {
                    activeList.removeChild(itemEl);
                    if (activeList.childNodes.length === 0) {
                        currentPageWrapper.removeChild(activeList);
                    }
                    
                    currentPageWrapper = getNextPageContainer();
                    
                    activeList = document.createElement('ul');
                    activeList.className = 'notes-list';
                    currentPageWrapper.appendChild(activeList);
                    
                    itemEl = document.createElement('li');
                    itemEl.className = 'notes-bullet';
                    itemEl.innerHTML = parseText(item.text, item.highlights);
                    activeList.appendChild(itemEl);
                } 
                else {
                    currentPageWrapper.removeChild(itemEl);
                    currentPageWrapper = getNextPageContainer();
                    currentPageWrapper.appendChild(itemEl);
                }
            }
        });
    });
    
    if (isDoublePage && pageNum % 2 !== 0) {
        pageNum++;
        const blankPage = createPageElement(pageNum, styleSettings, false);
        blankPage.querySelector('.page-content-wrapper').innerHTML = `
            <div style="opacity: 0.15; font-style: italic; display: flex; align-items: center; justify-content: center; height: 100%;">
                Notes End here.
            </div>`;
            
        const spiral = document.createElement('div');
        spiral.className = 'spiral-binder';
        for (let r = 0; r < 12; r++) {
            const ring = document.createElement('div');
            ring.className = 'spiral-ring';
            spiral.appendChild(ring);
        }
        
        currentSpread.appendChild(spiral);
        currentSpread.appendChild(blankPage);
    }
    
    pageCountBadge.textContent = `${pageNum} Pages`;
    btnExportPdf.disabled = false;
    btnExportPng.disabled = false;
}

/* ==========================================
   API AND GENERATION WORKFLOW
   ========================================== */

function startGeneration() {
    const isAiEnabled = enableAiCheckbox.checked;
    const provider = apiProviderSelect.value;
    const model = apiModelSelect.value;
    const apiKey = apiKeyInput.value.trim();
    
    if (isAiEnabled && !apiKey) {
        alert('Please enter an API Key, or disable AI Enhancement to run in offline heuristic mode.');
        return;
    }
    
    // Determine active tab
    const activeTab = document.querySelector('.tab-btn.active').getAttribute('data-tab');
    
    // Enter Loading State
    btnGenerate.disabled = true;
    btnGenerate.classList.add('loading');
    generationStatus.style.display = 'flex';
    resetStatusSteps();
    
    updateStatusStep('step-transcript', 'running');
    
    if (activeTab === 'youtube-tab') {
        const ytUrl = youtubeUrlInput.value.trim();
        if (!ytUrl) {
            alert('Please enter a YouTube video URL.');
            endLoadingState();
            return;
        }
        
        fetch('/api/transcript', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: ytUrl })
        })
        .then(res => {
            if (!res.ok) {
                return res.json().then(err => { throw new Error(err.detail || 'Failed to fetch transcript') });
            }
            return res.json();
        })
        .then(data => {
            updateStatusStep('step-transcript', 'completed');
            // Move to structuring
            triggerNoteStructuring(data.transcript, isAiEnabled, provider, apiKey, model);
        })
        .catch(err => {
            handleGenerationError(err.message);
        });
    } 
    else if (activeTab === 'text-tab') {
        const customText = customTextArea.value.trim();
        if (!customText) {
            alert('Please paste some transcript or text.');
            endLoadingState();
            return;
        }
        
        updateStatusStep('step-transcript', 'completed');
        triggerNoteStructuring(customText, isAiEnabled, provider, apiKey, model);
    } 
    else if (activeTab === 'pdf-tab') {
        if (!pdfFileInput.files || !pdfFileInput.files[0]) {
            alert('Please select a PDF file first.');
            endLoadingState();
            return;
        }
        
        const formData = new FormData();
        formData.append('file', pdfFileInput.files[0]);
        
        fetch('/api/pdf', {
            method: 'POST',
            body: formData
        })
        .then(res => {
            if (!res.ok) {
                return res.json().then(err => { throw new Error(err.detail || 'Failed to extract PDF text') });
            }
            return res.json();
        })
        .then(data => {
            updateStatusStep('step-transcript', 'completed');
            // Move to structuring
            triggerNoteStructuring(data.text, isAiEnabled, provider, apiKey, model);
        })
        .catch(err => {
            handleGenerationError(err.message);
        });
    }
}

function triggerNoteStructuring(contentText, isAiEnabled, provider, apiKey, model) {
    updateStatusStep('step-ai', 'running');
    
    let fetchUrl = '/api/heuristic-notes';
    let requestBody = { content: contentText };
    
    if (isAiEnabled) {
        fetchUrl = '/api/generate-notes';
        requestBody = {
            content: contentText,
            api_provider: provider,
            api_key: apiKey,
            model: model
        };
    }
    
    fetch(fetchUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
    })
    .then(res => {
        if (!res.ok) {
            return res.json().then(err => { throw new Error(err.detail || 'Failed to structure study notes') });
        }
        return res.json();
    })
    .then(dataStr => {
        // Parse string to JSON if it's returned as double-encoded JSON, or directly
        const notesJson = typeof dataStr === 'string' ? JSON.parse(dataStr) : dataStr;
        
        updateStatusStep('step-ai', 'completed');
        updateStatusStep('step-render', 'running');
        
        generatedNotesData = notesJson;
        
        setTimeout(() => {
            try {
                const placeholder = document.getElementById('notebook-placeholder');
                if (placeholder) placeholder.remove();
                
                renderNotes(notesJson);
                updateStatusStep('step-render', 'completed');
                endLoadingState();
            } catch (err) {
                handleGenerationError(`Rendering failed: ${err.message}`);
            }
        }, 500);
    })
    .catch(err => {
        handleGenerationError(err.message);
    });
}

// Loading cleanup
function endLoadingState() {
    btnGenerate.disabled = false;
    btnGenerate.classList.remove('loading');
}

function handleGenerationError(msg) {
    alert(`Error: ${msg}`);
    endLoadingState();
    resetStatusSteps();
}

function resetStatusSteps() {
    document.querySelectorAll('.status-step').forEach(step => {
        step.className = 'status-step';
    });
}

function updateStatusStep(stepId, state) {
    const el = document.getElementById(stepId);
    if (el) {
        el.className = `status-step ${state}`;
    }
}

/* ==========================================
   EXPORT UTILITIES (PDF & PNG)
   ========================================== */

function exportToPNG() {
    const pages = document.querySelectorAll('.notebook-page');
    if (pages.length === 0) return;
    
    btnExportPng.disabled = true;
    const oldText = btnExportPng.innerHTML;
    btnExportPng.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Rendering PNGs...';
    
    let renderedCount = 0;
    
    pages.forEach((page, index) => {
        html2canvas(page, {
            scale: 2,
            backgroundColor: '#fdfbf7',
            useCORS: true
        }).then(canvas => {
            const link = document.createElement('a');
            link.download = `${cleanFileName(generatedNotesData.chapter_title)}_page_${index + 1}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
            
            renderedCount++;
            if (renderedCount === pages.length) {
                btnExportPng.disabled = false;
                btnExportPng.innerHTML = oldText;
            }
        }).catch(err => {
            console.error(err);
            btnExportPng.disabled = false;
            btnExportPng.innerHTML = oldText;
            alert('Failed to export page as image.');
        });
    });
}

function exportToPDF() {
    const pages = document.querySelectorAll('.notebook-page');
    if (pages.length === 0) return;
    
    btnExportPdf.disabled = true;
    const oldText = btnExportPdf.innerHTML;
    btnExportPdf.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Building PDF...';
    
    const pageW = 620;
    const pageH = 870;
    
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF('p', 'px', [pageW, pageH]);
    
    let renderedCount = 0;
    
    function renderNextPage(index) {
        if (index >= pages.length) {
            pdf.save(`${cleanFileName(generatedNotesData.chapter_title)}_handwritten_notes.pdf`);
            btnExportPdf.disabled = false;
            btnExportPdf.innerHTML = oldText;
            return;
        }
        
        const page = pages[index];
        
        html2canvas(page, {
            scale: 2,
            backgroundColor: '#fdfbf7',
            useCORS: true
        }).then(canvas => {
            const imgData = canvas.toDataURL('image/jpeg', 0.95);
            
            if (index > 0) {
                pdf.addPage([pageW, pageH], 'p');
            }
            
            pdf.addImage(imgData, 'JPEG', 0, 0, pageW, pageH);
            
            renderNextPage(index + 1);
        }).catch(err => {
            console.error(err);
            btnExportPdf.disabled = false;
            btnExportPdf.innerHTML = oldText;
            alert('Failed to generate PDF document.');
        });
    }
    
    renderNextPage(0);
}

function cleanFileName(title) {
    return title.toLowerCase().replace(/[^a-z0-9]+/g, '_').substring(0, 30);
}
