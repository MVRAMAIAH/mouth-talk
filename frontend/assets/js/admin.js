/**
 * Shared Admin logic for Movie Management
 */

const GENERAL_GENRES = [
    'Action', 'Drama', 'Romance', 'Comedy', 'Thriller', 'Family',
    'Period', 'Historical', 'Crime', 'Mystery', 'Sci-Fi', 'Horror',
    'Fantasy', 'Adventure', 'Emotional', 'Musical', 'Biopic', 'Sports'
];

let selectedGenres = [];

function normalizeGenreTag(raw) {
    return String(raw || '').replace(/\s+/g, ' ').trim();
}

function addGenreTag(raw) {
    const clean = normalizeGenreTag(raw);
    if (!clean) return false;
    if (clean.length > 40) return false;
    if (selectedGenres.length >= 20) return false;
    if (selectedGenres.some((g) => g.toLowerCase() === clean.toLowerCase())) return false;
    selectedGenres.push(clean);
    renderGenreControls();
    return true;
}

function toggleGenreTag(tag) {
    const idx = selectedGenres.findIndex((g) => g.toLowerCase() === tag.toLowerCase());
    if (idx > -1) {
        selectedGenres.splice(idx, 1);
    } else if (selectedGenres.length < 20) {
        selectedGenres.push(tag);
    }
    renderGenreControls();
}

function renderGenreControls() {
    const pool = document.getElementById('genreTagPool');
    const selectedWrap = document.getElementById('genreSelectedWrap');
    const countEl = document.getElementById('genreSelectedCount');
    if (!pool || !selectedWrap) return;

    pool.replaceChildren();
    for (const g of GENERAL_GENRES) {
        const active = selectedGenres.some((s) => s.toLowerCase() === g.toLowerCase());
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `mt-genre-chip${active ? ' active' : ''}`;
        btn.setAttribute('aria-pressed', String(active));
        btn.textContent = g;
        btn.addEventListener('click', () => toggleGenreTag(g));
        pool.appendChild(btn);
    }

    selectedWrap.replaceChildren();
    if (selectedGenres.length === 0) {
        const hint = document.createElement('span');
        hint.className = 'mt-genre-empty';
        hint.textContent = 'No genres selected yet — click tags above or add a custom tag.';
        selectedWrap.appendChild(hint);
    } else {
        for (const g of selectedGenres) {
            const pill = document.createElement('span');
            pill.className = 'mt-genre-selected-pill';
            const lbl = document.createElement('span');
            lbl.textContent = g;
            const rm = document.createElement('button');
            rm.type = 'button';
            rm.className = 'mt-genre-remove';
            rm.setAttribute('aria-label', `Remove ${g}`);
            rm.textContent = '×';
            rm.addEventListener('click', () => {
                selectedGenres = selectedGenres.filter((x) => x.toLowerCase() !== g.toLowerCase());
                renderGenreControls();
            });
            pill.append(lbl, rm);
            selectedWrap.appendChild(pill);
        }
    }

    if (countEl) {
        countEl.textContent = selectedGenres.length > 0 ? `${selectedGenres.length} selected` : 'Optional';
    }
}

function injectAdminModal() {
    if (document.getElementById('movieModal')) return;

    const modalHTML = `
    <div id="movieModal" class="modal">
        <div class="modal-content">
            <div class="modal-header">
                <h2 id="modalTitle">Add New Movie</h2>
                <span class="close-btn" onclick="closeModal()">&times;</span>
            </div>
            <form id="addMovieForm">
                <div class="mt-admin-row">
                    <div class="form-group" style="flex: 1;">
                        <label>Movie ID (slug)</label>
                        <input type="text" id="movieId" class="premium-input" placeholder="e.g. hit3" required>
                    </div>
                    <div class="form-group" style="flex: 1;">
                        <label>Category</label>
                        <select id="movieCategory" class="premium-select" required>
                            <option value="tollywood">Tollywood</option>
                            <option value="kollywood">Kollywood</option>
                            <option value="bollywood">Bollywood</option>
                            <option value="mollywood">Mollywood</option>
                            <option value="sandalwood">Sandalwood</option>
                            <option value="hollywood">Hollywood</option>
                            <option value="webseries">Web Series</option>
                        </select>
                    </div>
                </div>
                <div class="form-group">
                    <div class="mt-genre-label-row">
                        <label>Genres (Select multiple tags)</label>
                        <span id="genreSelectedCount" class="mt-genre-count">Optional</span>
                    </div>
                    <div id="genreTagPool" class="mt-genre-pool" role="group" aria-label="General genre tags"></div>
                    <div class="mt-genre-custom-row">
                        <input type="text" id="genreCustomInput" class="premium-input" maxlength="40" placeholder="Add custom genre tag (e.g. Psychological Thriller)" autocomplete="off">
                        <button type="button" id="genreCustomAddBtn" class="mt-genre-add-btn">Add Tag</button>
                    </div>
                    <div id="genreSelectedWrap" class="mt-genre-selected-wrap"></div>
                </div>
                <div class="form-group">
                    <label>Movie Title</label>
                    <input type="text" id="movieTitle" class="premium-input" placeholder="e.g. Hit: The Third Case" required>
                </div>
                <div class="form-group">
                    <label>Poster (Upload File OR Paste URL)</label>
                    <div class="mt-admin-row mt-admin-poster-row">
                        <input type="file" id="moviePosterFile" accept="image/*" class="premium-input" style="flex: 1; padding: 8px;">
                        <span class="mt-admin-or">OR</span>
                        <input type="text" id="moviePoster" class="premium-input" placeholder="Paste image URL" style="flex: 1;">
                    </div>
                    <div id="uploadStatus" style="color: #B3B3B3; font-size: 12px; margin-top: 6px; display: none;">Uploading...</div>
                    <img id="posterPreview" style="max-width: 100%; max-height: 200px; margin-top: 10px; display: none; border: 1px solid #333333; border-radius: 8px;" alt="Poster Preview">
                </div>
                <div class="mt-admin-row">
                    <div class="form-group" style="flex: 1;">
                        <label>Actor</label>
                        <input type="text" id="movieActor" class="premium-input">
                    </div>
                    <div class="form-group" style="flex: 1;">
                        <label>Actress</label>
                        <input type="text" id="movieActress" class="premium-input">
                    </div>
                </div>
                <div class="mt-admin-row">
                    <div class="form-group" style="flex: 1;">
                        <label>Director</label>
                        <input type="text" id="movieDirector" class="premium-input">
                    </div>
                    <div class="form-group" style="flex: 1;">
                        <label>Music Director</label>
                        <input type="text" id="movieMusic" class="premium-input">
                    </div>
                </div>
                <div class="form-group">
                    <label>Producer</label>
                    <input type="text" id="movieProducer" class="premium-input">
                </div>
                <div class="form-group">
                    <label>Trailer URL (YouTube Embed)</label>
                    <input type="text" id="movieTrailer" class="premium-input">
                </div>
                <div class="form-group">
                    <label>Synopsis</label>
                    <textarea id="movieSynopsis" class="premium-input" rows="3"></textarea>
                </div>
                <div style="display: flex; gap: 10px;">
                    <button type="submit" class="submit-btn premium-btn" id="saveBtn" style="flex: 2;">Save Movie</button>
                    <button type="button" class="delete-btn premium-btn" id="deleteBtn" style="flex: 1; margin-top: 20px; background: rgba(233, 93, 106, 0.14); border: 1px solid rgba(233, 93, 106, 0.45); color: #F28B95; display: none;">Delete</button>
                </div>
            </form>
        </div>
    </div>
    <style>
        .modal {
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.9);
            z-index: 2000;
            justify-content: center;
            align-items: center;
        }
        .modal-content {
            background: #1F1F1F;
            padding: 30px;
            border-radius: 16px;
            width: 92%;
            max-width: 560px;
            border: 1px solid #333333;
            box-shadow: 0 24px 60px rgba(0, 0, 0, 0.72);
            max-height: 90vh;
            overflow-y: auto;
            color: #FFFFFF;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
        }
        .modal-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 20px;
        }
        .modal-header h2 {
            color: #FFFFFF;
            font-family: 'Space Grotesk', 'Inter', sans-serif;
            font-size: 22px;
            margin: 0;
        }
        .mt-genre-label-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            margin-bottom: 8px;
        }
        .mt-genre-label-row label {
            margin-bottom: 0;
        }
        .mt-genre-count {
            font-size: 12px;
            color: #1ED760;
            font-weight: 600;
        }
        .mt-genre-pool {
            display: flex;
            flex-wrap: wrap;
            gap: 7px;
            margin-bottom: 10px;
        }
        .mt-genre-chip {
            height: 30px;
            padding: 0 12px;
            border-radius: 999px;
            border: 1px solid #3A3A3A;
            background: #282828;
            color: #E0E0E0;
            font-family: 'Inter', sans-serif;
            font-size: 12px;
            font-weight: 500;
            cursor: pointer;
            transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
        }
        .mt-genre-chip:hover {
            border-color: #1ED760;
            color: #FFFFFF;
            background: #333333;
        }
        .mt-genre-chip.active {
            background: #1ED760;
            border-color: #1ED760;
            color: #000000;
            font-weight: 700;
        }
        .mt-genre-custom-row {
            display: flex;
            gap: 8px;
            align-items: center;
            margin-bottom: 10px;
        }
        .mt-genre-custom-row input {
            flex: 1;
            min-width: 0;
        }
        .mt-genre-add-btn {
            height: 40px;
            padding: 0 14px;
            border-radius: 8px;
            border: 1px solid rgba(30, 215, 96, 0.5);
            background: #141414;
            color: #1ED760;
            font-family: 'Inter', sans-serif;
            font-size: 12px;
            font-weight: 600;
            white-space: nowrap;
            cursor: pointer;
            transition: background-color 0.15s ease, color 0.15s ease;
        }
        .mt-genre-add-btn:hover {
            background: #1ED760;
            color: #000000;
        }
        .mt-genre-selected-wrap {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
            padding: 8px 10px;
            border-radius: 8px;
            background: #141414;
            border: 1px solid #2A2A2A;
            min-height: 38px;
            align-items: center;
        }
        .mt-genre-empty {
            font-size: 12px;
            color: #8A8A8A;
        }
        .mt-genre-selected-pill {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            height: 26px;
            padding: 0 8px 0 10px;
            border-radius: 999px;
            background: rgba(30, 215, 96, 0.14);
            border: 1px solid rgba(30, 215, 96, 0.45);
            color: #FFFFFF;
            font-size: 12px;
            font-weight: 500;
        }
        .mt-genre-remove {
            background: none;
            border: none;
            padding: 0;
            color: #B3B3B3;
            font-size: 15px;
            line-height: 1;
            cursor: pointer;
        }
        .mt-genre-remove:hover {
            color: #FFFFFF;
        }
        .close-btn {
            color: white;
            font-size: 28px;
            cursor: pointer;
        }
        .form-group {
            margin-bottom: 15px;
            text-align: left;
        }
        .form-group label {
            display: block;
            margin-bottom: 5px;
            font-size: 14px;
            color: rgba(255, 255, 255, 0.7);
        }
        .form-group input,
        .form-group select,
        .form-group textarea {
            width: 100%;
        }
        .form-group input:focus,
        .form-group select:focus,
        .form-group textarea:focus {
            outline: none;
        }
        .submit-btn {
            width: 100%;
            margin-top: 20px;
        }
        .mt-admin-row {
            display: flex;
            gap: 15px;
        }
        .mt-admin-poster-row {
            gap: 10px;
            align-items: center;
        }
        .mt-admin-or {
            color: #9A9A9A;
            font-size: 12px;
            flex-shrink: 0;
        }
        @media (max-width: 560px) {
            .modal-content {
                width: 96%;
                padding: 20px 16px;
                max-height: 92dvh;
                border-radius: 14px;
            }
            .mt-admin-row {
                flex-direction: column;
                gap: 0;
            }
            .mt-admin-poster-row {
                gap: 8px;
                align-items: stretch;
            }
            .mt-admin-or {
                text-align: center;
            }
            .mt-genre-custom-row {
                flex-direction: column;
                align-items: stretch;
            }
        }
        .edit-overlay {
            /* Handled globally via premium-buttons.css */
            position: absolute;
            top: 10px;
            right: 10px;
            z-index: 10;
        }
    </style>
    `;

    const div = document.createElement('div');
    div.innerHTML = modalHTML;
    document.body.appendChild(div);

    // Apply premium-btn class to injected buttons
    const btns = div.querySelectorAll('.submit-btn, .edit-overlay');
    btns.forEach(b => b.classList.add('premium-btn'));

    document.getElementById('addMovieForm').addEventListener('submit', handleMovieSubmit);
    document.getElementById('deleteBtn').addEventListener('click', () => {
        const id = document.getElementById('movieId').value;
        handleDeleteMovie(id);
    });

    document.getElementById('moviePosterFile').addEventListener('change', handlePosterUpload);
    document.getElementById('moviePoster').addEventListener('input', (e) => {
        const preview = document.getElementById('posterPreview');
        if (e.target.value) {
            preview.src = e.target.value;
            preview.style.display = 'block';
        } else {
            preview.style.display = 'none';
        }
    });

    const customInput = document.getElementById('genreCustomInput');
    const customAddBtn = document.getElementById('genreCustomAddBtn');
    const handleAddCustom = () => {
        if (!customInput) return;
        if (addGenreTag(customInput.value)) {
            customInput.value = '';
        }
        customInput.focus();
    };
    customAddBtn?.addEventListener('click', handleAddCustom);
    customInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleAddCustom();
        }
    });
    renderGenreControls();
}

function openModal(movieData = null) {
    const form = document.getElementById('addMovieForm');
    if (!form) {
        injectAdminModal();
    }

    document.getElementById('addMovieForm').reset();
    const uploadStatus = document.getElementById('uploadStatus');
    if (uploadStatus) {
        uploadStatus.style.display = 'none';
        uploadStatus.style.color = '#B3B3B3';
    }
    const preview = document.getElementById('posterPreview');
    if (preview) {
        preview.style.display = 'none';
        preview.src = '';
    }

    if (movieData) {
        document.getElementById('modalTitle').textContent = 'Edit Movie';
        document.getElementById('saveBtn').textContent = 'Update Movie';
        document.getElementById('movieId').value = movieData.id;
        document.getElementById('movieId').readOnly = true;
        document.getElementById('movieTitle').value = movieData.title || '';
        document.getElementById('movieCategory').value = movieData.category || 'tollywood';
        document.getElementById('moviePoster').value = movieData.poster || '';
        if (movieData.poster) {
            const tempPreview = document.getElementById('posterPreview');
            if (tempPreview) {
                if (movieData.poster.startsWith('http') || movieData.poster.startsWith('data:')) {
                    tempPreview.src = movieData.poster;
                } else {
                    const filename = movieData.poster.includes('.') ? movieData.poster : movieData.poster + '.jpg';
                    tempPreview.src = '/assets/images/' + encodeURIComponent(filename);
                }
                tempPreview.style.display = 'block';
            }
        }
        document.getElementById('movieActor').value = movieData.actor || '';
        document.getElementById('movieActress').value = movieData.actress || '';
        document.getElementById('movieDirector').value = movieData.director || '';
        document.getElementById('movieMusic').value = movieData.music || '';
        document.getElementById('movieProducer').value = movieData.producer || '';
        document.getElementById('movieTrailer').value = movieData.trailer || '';
        document.getElementById('movieSynopsis').value = movieData.synopsis || '';
        selectedGenres = Array.isArray(movieData.genres)
            ? [...new Set(movieData.genres.map((g) => normalizeGenreTag(g)).filter(Boolean))]
            : [];
        renderGenreControls();
        document.getElementById('deleteBtn').style.display = 'block';
    } else {
        document.getElementById('modalTitle').textContent = 'Add New Movie';
        document.getElementById('saveBtn').textContent = 'Save Movie';
        document.getElementById('movieId').readOnly = false;
        selectedGenres = [];
        renderGenreControls();
        document.getElementById('deleteBtn').style.display = 'none';
    }

    document.getElementById('movieModal').style.display = 'flex';
}

function closeModal() {
    document.getElementById('movieModal').style.display = 'none';
}

function notifyAdmin(message, type = 'info') {
    if (typeof mtToast === 'function') {
        mtToast(message, type);
    } else {
        alert(message);
    }
}

async function handleMovieSubmit(e) {
    e.preventDefault();
    let trailerInput = document.getElementById('movieTrailer').value;
    if (trailerInput.includes('<iframe')) {
        const match = trailerInput.match(/src="([^"]+)"/);
        if (match) trailerInput = match[1];
    }

    const movieData = {
        id: document.getElementById('movieId').value,
        title: document.getElementById('movieTitle').value,
        category: document.getElementById('movieCategory').value,
        poster: document.getElementById('moviePoster').value,
        actor: document.getElementById('movieActor').value,
        actress: document.getElementById('movieActress').value,
        director: document.getElementById('movieDirector').value,
        music: document.getElementById('movieMusic').value,
        producer: document.getElementById('movieProducer').value,
        trailer: trailerInput,
        synopsis: document.getElementById('movieSynopsis').value,
        genres: [...selectedGenres]
    };

    try {
        const res = await fetch('/api/movies', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(movieData)
        });

        if (res.ok) {
            notifyAdmin('Movie saved successfully.', 'success');
            closeModal();
            setTimeout(() => location.reload(), 450);
        } else {
            const err = await res.json();
            notifyAdmin('Error: ' + (err.error || 'Could not save movie.'), 'error');
        }
    } catch (err) {
        notifyAdmin('Connection error. Please try again.', 'error');
    }
}

async function handlePosterUpload(e) {
    const file = e.target.files[0];
    if (!file) {
        const preview = document.getElementById('posterPreview');
        if (preview) preview.style.display = 'none';
        return;
    }

    const uploadStatus = document.getElementById('uploadStatus');
    const posterInput = document.getElementById('moviePoster');
    const preview = document.getElementById('posterPreview');
    const saveBtn = document.getElementById('saveBtn');

    const reader = new FileReader();
    reader.onload = async (event) => {
        const base64 = event.target.result;
        
        if (preview) {
            preview.src = base64;
            preview.style.display = 'block';
        }

        try {
            saveBtn.disabled = true;
            uploadStatus.style.display = 'block';
            uploadStatus.style.color = '#B3B3B3';
            uploadStatus.textContent = 'Uploading poster... Please wait.';

            const res = await fetch('/api/upload-image', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ filename: file.name, base64 })
            });

            const data = await res.json();
            if (data.success) {
                posterInput.value = data.url;
                uploadStatus.textContent = 'Poster uploaded successfully.';
                uploadStatus.style.color = '#1ED760';
            } else {
                throw new Error(data.error || 'Server error');
            }
        } catch (err) {
            console.error('Upload Error:', err);
            uploadStatus.textContent = err.message || 'Image upload failed. Try pasting a URL instead.';
            uploadStatus.style.color = '#E95D6A';
        } finally {
            saveBtn.disabled = false;
        }
    };
    reader.readAsDataURL(file);
}

async function handleDeleteMovie(id) {
    if (!confirm(`Are you sure you want to PERMANENTLY delete movie "${id}"? This cannot be undone.`)) {
        return;
    }

    try {
        const res = await fetch(`/api/movies/${id}`, {
            method: 'DELETE'
        });

        if (res.ok) {
            notifyAdmin('Movie deleted successfully.', 'success');
            closeModal();
            setTimeout(() => location.reload(), 450);
        } else {
            const err = await res.json();
            notifyAdmin('Error deleting movie: ' + (err.error || 'Server error.'), 'error');
        }
    } catch (err) {
        notifyAdmin('Connection error while deleting.', 'error');
    }
}
