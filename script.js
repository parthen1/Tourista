document.addEventListener('DOMContentLoaded', () => {
    // === DOM Elements ===
    const navItems = document.querySelectorAll('.nav-item');
    const viewSections = document.querySelectorAll('.view-section');

    // Mobile Menu
    const sidebar = document.getElementById('sidebar');
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const mobileCloseBtn = document.getElementById('mobile-close-btn');

    // AI Trip Elements
    const generateAiBtn = document.getElementById('generate-ai-btn');
    const aiResults = document.getElementById('ai-results');
    const aiPromptInput = document.getElementById('ai-prompt');
    const loadingState = aiResults ? aiResults.querySelector('.loading-state') : null;
    const itineraryContent = aiResults ? aiResults.querySelector('.itinerary-content') : null;

    // Currency Swap
    const swapBtn = document.querySelector('.swap-btn');

    // Data Containers
    const citiesGrid = document.querySelector('.cities-grid');
    const eventList = document.querySelector('.event-list');
    const savedTripsContainer = document.querySelector('#saved-trips');

    // API Base
    const API_BASE = '/api';

    const CITY_DETAILS = {
        Ahmedabad: {
            coordinates: [23.0225, 72.5714],
            subtitle: 'Heritage & Modernity',
            imageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8e/Sabarmati_riverside.jpg/1280px-Sabarmati_riverside.jpg',
            imageCreditUrl: 'https://commons.wikimedia.org/wiki/File:Sabarmati_riverside.jpg'
        },
        Gandhinagar: {
            coordinates: [23.2156, 72.6369],
            subtitle: 'The Green Capital',
            imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/7/77/Akshardham_Gandhinagar_Gujarat.jpg',
            imageCreditUrl: 'https://commons.wikimedia.org/wiki/File:Akshardham_Gandhinagar_Gujarat.jpg'
        },
        Mehsana: {
            coordinates: [23.5880, 72.3693],
            subtitle: 'Gateway to North Gujarat',
            imageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/df/Rajmahal_Mehsana_Gujarat_India.jpg/1280px-Rajmahal_Mehsana_Gujarat_India.jpg',
            imageCreditUrl: 'https://commons.wikimedia.org/wiki/File:Rajmahal_Mehsana_Gujarat_India.jpg'
        }
    };

    // Map Global References
    let mainMap = null;
    const cityMarkers = new Map();
    let routingMap = null;
    let routingControl = null;

    // === Navigation Logic (SPA Routing) ===
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            navItems.forEach(nav => nav.classList.remove('active'));
            viewSections.forEach(section => section.classList.remove('active'));
            item.classList.add('active');

            const targetId = item.getAttribute('data-target');
            const targetSection = document.getElementById(targetId);
            if (targetSection) targetSection.classList.add('active');

            if (window.innerWidth <= 768) sidebar.classList.remove('open');

            // Load specific view data
            if (targetId === 'dashboard') loadDashboardData();
            if (targetId === 'saved-trips') loadSavedTrips();

            // Initialize maps when their section becomes visible
            if (targetId === 'map-view') {
                // minor timeout to allow CSS transition to finish before calculating bounds
                setTimeout(initMainMap, 300);
            }
            if (targetId === 'custom-trip') {
                setTimeout(initRoutingMap, 300);
            }
        });
    });

    // === Mobile Menu Toggles ===
    if (mobileMenuBtn && sidebar) mobileMenuBtn.addEventListener('click', () => sidebar.classList.add('open'));
    if (mobileCloseBtn && sidebar) mobileCloseBtn.addEventListener('click', () => sidebar.classList.remove('open'));

    // === Theme Toggle (Light/Dark) ===
    const themeBtn = document.getElementById('theme-toggle-btn');
    const themeIcon = themeBtn ? themeBtn.querySelector('i') : null;

    // Load saved theme preference
    const savedTheme = localStorage.getItem('tourista-theme');
    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
        if (themeIcon) {
            themeIcon.classList.remove('ph-sun');
            themeIcon.classList.add('ph-moon');
        }
    }

    if (themeBtn) {
        themeBtn.addEventListener('click', () => {
            const isLight = document.body.classList.toggle('light-theme');
            if (isLight) {
                localStorage.setItem('tourista-theme', 'light');
                themeIcon.classList.remove('ph-sun');
                themeIcon.classList.add('ph-moon');
            } else {
                localStorage.setItem('tourista-theme', 'dark');
                themeIcon.classList.remove('ph-moon');
                themeIcon.classList.add('ph-sun');
            }
        });
    }

    // === Fetch Data Functions ===

    async function loadDashboardData() {
        if (!citiesGrid || !eventList) return;

        try {
            // Fetch Cities
            const citiesRes = await fetch(`${API_BASE}/cities`);
            if (!citiesRes.ok) throw new Error(`City request failed: ${citiesRes.status}`);
            const citiesData = await citiesRes.json();

            if (citiesData.data && citiesData.data.length > 0) {
                let html = '';
                citiesData.data.forEach(city => {
                    const details = CITY_DETAILS[city.name];
                    const imageUrl = details ? details.imageUrl : city.image_url;
                    const subtitle = details ? details.subtitle : (city.subtitle || '');
                    html += `
                        <div class="city-card" style="background-image: url('${imageUrl}');">
                            <div class="city-card-overlay">
                                <h3>${city.name}</h3>
                                <p>${subtitle}</p>
                                <button class="btn btn-primary city-explore-btn" data-city="${city.name}" type="button">Explore <i class="ph ph-arrow-right"></i></button>
                                ${details ? `<a class="city-image-credit" href="${details.imageCreditUrl}" target="_blank" rel="noopener noreferrer">Photo: Wikimedia Commons</a>` : ''}
                            </div>
                        </div>
                    `;
                });
                // Add the static search card at the end
                html += `
                    <div class="city-card search-custom">
                        <div class="search-custom-inner">
                            <div class="icon-wrapper"><i class="ph ph-globe-hemisphere-east"></i></div>
                            <h3>Any City</h3>
                            <p>Search globally</p>
                            <button class="btn btn-secondary">Search <i class="ph ph-magnifying-glass"></i></button>
                        </div>
                    </div>
                `;
                citiesGrid.innerHTML = html;
            }

            // Fetch Events
            const eventsRes = await fetch(`${API_BASE}/events`);
            const eventsData = await eventsRes.json();

            if (eventsData.data && eventsData.data.length > 0) {
                let html = '';
                eventsData.data.forEach(event => {
                    html += `
                        <li>
                            <div class="event-date">${event.event_date}</div>
                            <div class="event-details">
                                <strong>${event.title}</strong>
                                <span>${event.location}</span>
                            </div>
                        </li>
                    `;
                });
                eventList.innerHTML = html;
            }
        } catch (err) {
            console.error("Failed to load dashboard data", err);
        }
    }

    async function loadSavedTrips() {
        if (!savedTripsContainer) return;

        const headerHtml = `
            <div class="section-header">
                <h2>My Saved Trips</h2>
                <button class="btn btn-primary" onclick="document.querySelector('[data-target=\\'custom-trip\\']').click()"><i class="ph ph-plus"></i> New Trip</button>
            </div>
        `;

        try {
            const res = await fetch(`${API_BASE}/trips`);
            const data = await res.json();

            if (data.data && data.data.length > 0) {
                let listHtml = '<div style="display:flex; flex-direction:column; gap:1.5rem;">';
                data.data.forEach(trip => {
                    // Check if it's a multi-stop custom route
                    const isCustomRoute = trip.description.startsWith('Route: ');
                    const routeAttr = isCustomRoute ? trip.description : '';

                    // Retrieve existing day-by-day notes if any (defaulting to empty string)
                    // We'll use a data attribute to store this so the modal can read it.
                    const itineraryNotes = trip.itinerary || '';

                    listHtml += `
                        <div class="glass-panel" style="margin-bottom: 2rem; border-left: 4px solid var(--accent-primary);">
                            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1rem;">
                                <div>
                                    <h3 style="margin-bottom: 0.5rem; display:flex; align-items:center; gap:0.5rem;">
                                        ${trip.title}
                                        ${isCustomRoute ? '<span class="badge" style="position:static; background:var(--accent-primary); font-size:0.7rem; padding:0.2rem 0.6rem;">Map Route</span>' : ''}
                                    </h3>
                                    <p style="color: var(--text-secondary); white-space:pre-line">${trip.description}</p>
                                    ${trip.price ? `<p style="margin-top:0.5rem; font-weight:600; color:var(--accent-secondary);">Estimated Cost: $${trip.price}</p>` : ''}
                                </div>
                                <button class="icon-btn tooltip" style="color: var(--danger);"><i class="ph ph-trash"></i></button>
                            </div>

                            <!-- Day-by-Day Notes Preview -->
                            ${itineraryNotes ? `
                            <div style="background:rgba(0,0,0,0.1); padding:1rem; border-radius:8px; margin-bottom:1rem; border:1px dashed rgba(255,255,255,0.1); max-height:100px; overflow:hidden; position:relative;">
                                <h4 style="font-size:0.9rem; margin-bottom:0.5rem; color:var(--text-muted);"><i class="ph ph-notebook"></i> Day-by-Day Notes</h4>
                                <p style="font-size:0.85rem; color:var(--text-secondary); white-space:pre-line">${itineraryNotes}</p>
                                <div style="position:absolute; bottom:0; left:0; right:0; height:40px; background:linear-gradient(transparent, var(--bg-surface));"></div>
                            </div>
                            ` : ''}

                            <div style="display: flex; gap: 1rem; margin-top: 1.5rem;">
                                ${isCustomRoute
                            ? `<button class="btn btn-primary view-map-btn w-100" data-route="${routeAttr}"><i class="ph ph-map-trifold"></i> View Map</button>`
                            : `<button class="btn btn-secondary w-100"><i class="ph ph-file-text"></i> View Full Details</button>`
                        }
                                <button class="btn btn-secondary w-100 open-itinerary-btn" data-id="${trip.id}" data-notes="${encodeURIComponent(itineraryNotes)}"><i class="ph ph-pencil-simple"></i> ${itineraryNotes ? 'Edit' : 'Add'} Itinerary</button>
                            </div>
                        </div>
                    `;
                });
                listHtml += '</div>';
                savedTripsContainer.innerHTML = headerHtml + listHtml;
            } else {
                savedTripsContainer.innerHTML = headerHtml + `
                    <div class="empty-state">
                        <div class="icon-wrapper large"><i class="ph ph-folder-open"></i></div>
                        <h3>No trips saved yet 😊</h3>
                        <p>Generate an AI trip or plan a custom route to save it here.</p>
                        <button class="btn btn-secondary mt-3" onclick="document.querySelector('[data-target=\\'ai-trip\\']').click()">Try AI Planner</button>
                    </div>
                `;
            }
        } catch (err) {
            console.error("Failed to load trips", err);
            savedTripsContainer.innerHTML = headerHtml + `
                <div class="empty-state">
                    <div class="icon-wrapper large"><i class="ph ph-cloud-slash"></i></div>
                    <h3>Saved trips are temporarily unavailable</h3>
                    <p>We couldn't reach the trips server, so we can't check your saved trips right now. Please try again later.</p>
                </div>
            `;
        }
    }

    // === AI Trip Generator Logic (Real API Integration via Navigation & Overpass) ===
    if (generateAiBtn) {
        generateAiBtn.addEventListener('click', async () => {
            const destInput = document.getElementById('ai-destination').value.trim();
            const daysInput = parseInt(document.getElementById('ai-days').value) || 2;

            if (!destInput) {
                alert("Please enter a destination city.");
                return;
            }

            aiResults.style.display = 'block';
            if (loadingState) loadingState.style.display = 'block';
            if (itineraryContent) itineraryContent.style.display = 'none';

            // Gather active tags (e.g. Historic, Museum, Nature)
            const activeTags = Array.from(document.querySelectorAll('.tag.active')).map(t => t.innerText.toLowerCase());

            try {
                // Step 1: Geocode Destination
                const geoRes = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(destInput)}&limit=1`);
                const geoData = await geoRes.json();

                if (geoData.length === 0) throw new Error("Destination not found.");

                const lat = parseFloat(geoData[0].lat);
                const lon = parseFloat(geoData[0].lon);

                // Step 2: Build Overpass API Query based on Tags
                // Radius in meters (around 15km)
                const radius = 15000;
                let poiTypes = [];

                if (activeTags.includes('historic')) poiTypes.push('node["historic"]');
                if (activeTags.includes('museum')) poiTypes.push('node["tourism"="museum"]');
                if (activeTags.includes('nature')) poiTypes.push('node["leisure"="park"]');
                if (activeTags.includes('restaurant')) poiTypes.push('node["amenity"="restaurant"]');

                // Fallback generic attractions if no tags or broad query
                if (poiTypes.length === 0 || activeTags.includes('attraction')) {
                    poiTypes.push('node["tourism"="attraction"]');
                    poiTypes.push('node["tourism"="viewpoint"]');
                }

                // Construct Overpass QL Query
                const overpassQuery = `
                    [out:json][timeout:25];
                    (
                      ${poiTypes.map(tag => `${tag}(around:${radius},${lat},${lon});`).join('\n  ')}
                    );
                    out body 50;
                `;

                // Step 3: Fetch POIs
                const overpassRes = await fetch('https://overpass-api.de/api/interpreter', {
                    method: 'POST',
                    body: overpassQuery
                });
                const overpassData = await overpassRes.json();

                // Step 4: Map and Chunk Results into an Itinerary
                // Filter out unnamed nodes
                const validPois = overpassData.elements.filter(el => el.tags && el.tags.name);

                // Shuffle for variety
                const shuffledPois = validPois.sort(() => 0.5 - Math.random());

                if (shuffledPois.length === 0) throw new Error("No points of interest found in this area.");

                // How many POIs per day? (Say, 3 to 4)
                const poisPerDay = 3;
                let generatedDetails = `Your customized ${daysInput}-day trip to ${geoData[0].name.split(',')[0]}!\n\n`;
                let dayCounter = 1;
                let allSortedNames = [geoData[0].name.split(',')[0]]; // Start with City for mapping later

                for (let i = 0; i < Math.min(shuffledPois.length, daysInput * poisPerDay); i += poisPerDay) {
                    const dailyChunk = shuffledPois.slice(i, i + poisPerDay);
                    generatedDetails += `**Day ${dayCounter}**\n`;

                    dailyChunk.forEach(poi => {
                        const type = poi.tags.historic ? "Historic Site" : (poi.tags.amenity || poi.tags.tourism || "Attraction");
                        generatedDetails += `- ${poi.tags.name} (${type})\n`;
                        allSortedNames.push(poi.tags.name);
                    });
                    generatedDetails += '\n';
                    dayCounter++;
                    if (dayCounter > daysInput) break;
                }

                // Prepare save data
                const fakeCost = Math.floor(Math.random() * 500) * daysInput;
                const tripData = {
                    title: `AI Trip to ${geoData[0].name.split(',')[0]}`,
                    details: generatedDetails.trim(),
                    cost: `$${fakeCost}`,
                    pois_string: allSortedNames.join(' ➔ ') // For the map viewer logic later
                };

                if (loadingState) loadingState.style.display = 'none';

                if (itineraryContent) {
                    const itineraryHTML = `
                        <div style="text-align: left; background: rgba(0,0,0,0.2); border-radius: 16px; padding: 2rem; border: 1px solid rgba(168, 85, 247, 0.3);">
                            <h3 style="color: var(--accent-secondary); margin-bottom: 1.5rem;"><i class="ph-fill ph-check-circle"></i> AI Itinerary Generated!</h3>
                            <h4 style="margin-bottom: 1rem; font-size:1.2rem;">${tripData.title}</h4>
                            <p style="color: var(--text-secondary); margin-bottom: 1rem; white-space:pre-line">${tripData.details}</p>
                            <span style="display:inline-block; padding: 4px 12px; background: rgba(168, 85, 247, 0.1); border-radius: 20px; font-size: 0.9rem; font-weight:600; color: var(--accent-secondary);">Estimated Cost: ${tripData.cost}</span>

                            <div style="margin-top: 2rem; display: flex; gap: 1rem;">
                                <button class="btn btn-primary" id="save-trip-btn" style="flex:1;"><i class="ph ph-floppy-disk"></i> Save to Trips</button>
                                <button class="btn btn-secondary" id="map-ai-trip-btn" data-sequence="${tripData.pois_string}" style="flex:1;"><i class="ph ph-map-trifold"></i> Map View</button>
                            </div>
                        </div>
                    `;
                    itineraryContent.innerHTML = itineraryHTML;
                    itineraryContent.style.display = 'block';
                    itineraryContent.style.animation = 'fadeIn 0.5s ease';

                    // Attach save listener
                    document.getElementById('save-trip-btn').addEventListener('click', async (e) => {
                        const btn = e.target.closest('button');
                        btn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Saving...';
                        btn.disabled = true;

                        await fetch(`${API_BASE}/trips`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(tripData)
                        });

                        btn.innerHTML = '<i class="ph ph-check"></i> Saved!';
                        loadSavedTrips(); // refresh trips panel in background
                    });

                    // Attach Map View listener (We will wire this up along with the general Document Map handler)
                    document.getElementById('map-ai-trip-btn').addEventListener('click', (e) => {
                        const seq = e.target.closest('button').getAttribute('data-sequence');
                        // Mocking a Custom Trip navigation click
                        const mockTarget = document.createElement('div');
                        mockTarget.className = 'view-map-btn';
                        mockTarget.setAttribute('data-route', `Route: ${seq}`);
                        document.body.appendChild(mockTarget);
                        mockTarget.click();
                        mockTarget.remove();
                    });
                }

            } catch (err) {
                console.error("AI Generation Failed:", err);
                if (loadingState) loadingState.style.display = 'none';
                itineraryContent.innerHTML = `<div style="color:var(--danger); padding:1rem; text-align:center;">Failed to generate route: ${err.message}</div>`;
                itineraryContent.style.display = 'block';
            }
        });
    }

    // Toggle tags active state
    document.querySelectorAll('.tag').forEach(tag => {
        tag.addEventListener('click', () => {
            tag.classList.toggle('active');
            if (tag.classList.contains('active')) {
                tag.style.background = 'var(--accent-primary)';
                tag.style.color = '#fff';
            } else {
                tag.style.background = 'rgba(255,255,255,0.1)';
            }
        });
    });

    // === External APIs: Currency ===
    async function loadCurrencyRates() {
        try {
            const res = await fetch('https://open.er-api.com/v6/latest/USD');
            const data = await res.json();
            if (data && data.rates) {
                const currencyCodes = Object.keys(data.rates);

                const fromSelect = document.getElementById('currency-from');
                const toSelect = document.getElementById('currency-to');
                const fromAmount = document.getElementById('currency-amount-from');
                const toAmount = document.getElementById('currency-amount-to');
                const rateDisplay = document.getElementById('rate-display');
                const swapBtn = document.getElementById('swap-currency-btn');

                if (!fromSelect || !toSelect || !fromAmount || !toAmount) return;

                // Populate Dropdowns
                let optionsHtml = '';
                currencyCodes.forEach(code => {
                    optionsHtml += `<option value="${code}">${code}</option>`;
                });
                fromSelect.innerHTML = optionsHtml;
                toSelect.innerHTML = optionsHtml;

                // Set defaults if they exist
                if (data.rates['USD']) fromSelect.value = 'USD';
                if (data.rates['INR']) toSelect.value = 'INR';

                // Conversion Logic
                const convert = () => {
                    const fromCurrency = fromSelect.value;
                    const toCurrency = toSelect.value;
                    const amount = parseFloat(fromAmount.value) || 0;

                    const rateFromUSD = data.rates[fromCurrency];
                    const rateToUSD = data.rates[toCurrency];

                    // Convert: Amount * (TargetRate / BaseRate)
                    const convertedVal = amount * (rateToUSD / rateFromUSD);

                    // Display specific conversion rate
                    const unitRate = (rateToUSD / rateFromUSD).toFixed(4);

                    toAmount.value = convertedVal.toFixed(2);
                    rateDisplay.innerText = `1 ${fromCurrency} = ${unitRate} ${toCurrency}`;
                };

                // Event Listeners
                fromSelect.addEventListener('change', convert);
                toSelect.addEventListener('change', convert);
                fromAmount.addEventListener('input', convert);

                if (swapBtn) {
                    swapBtn.addEventListener('click', () => {
                        const temp = fromSelect.value;
                        fromSelect.value = toSelect.value;
                        toSelect.value = temp;
                        convert();
                    });
                }

                // Initial calculation
                convert();
            }
        } catch (err) {
            console.error("Failed to load currency rates:", err);
            const rateDisplay = document.getElementById('rate-display');
            if (rateDisplay) rateDisplay.innerText = "Error loading live rates.";
        }
    }

    // === Interactive Map Logic ===

    // Main Map (Explore)
    function initMainMap() {
        if (mainMap !== null) return; // Prevent double init

        const mapDiv = document.getElementById('main-map');
        mapDiv.innerHTML = '';
        mapDiv.style.display = 'block';

        mainMap = L.map('main-map').setView([23.2156, 72.6369], 9); // Center between Ahmedabad/Gandhinagar

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors'
        }).addTo(mainMap);

        Object.entries(CITY_DETAILS).forEach(([name, details]) => {
            const marker = L.marker(details.coordinates)
                .addTo(mainMap)
                .bindPopup(`<b>${name}</b><br>${details.subtitle}.`);
            cityMarkers.set(name, marker);
        });
    }

    function exploreCity(cityName) {
        const details = CITY_DETAILS[cityName];
        const customTripNavItem = document.querySelector('[data-target="custom-trip"]');
        if (!details || !customTripNavItem) return;

        customTripNavItem.click();
        const startPoint = document.getElementById('start-point');
        if (startPoint) startPoint.value = cityName;
    }

    // Custom Routing Map
    function initRoutingMap() {
        if (routingMap !== null) return;

        const mapDiv = document.getElementById('routing-map');
        mapDiv.innerHTML = '';
        mapDiv.style.display = 'block';

        routingMap = L.map('routing-map').setView([23.0225, 72.5714], 13);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OSM contributors'
        }).addTo(routingMap);

        // Dynamic Stop Addition
        const addStopBtn = document.getElementById('add-stop-btn');
        const waypointsContainer = document.getElementById('waypoints-container');
        let stopCount = 1;

        if (addStopBtn) {
            addStopBtn.addEventListener('click', () => {
                stopCount++;
                const div = document.createElement('div');
                div.className = 'form-group waypoint-stop';
                div.innerHTML = `
                    <label>Destination ${stopCount}</label>
                    <div class="input-with-icon">
                        <i class="ph ph-flag-checkered"></i>
                        <input type="text" class="waypoint-input" placeholder="Stop ${stopCount}">
                    </div>
                `;
                waypointsContainer.appendChild(div);
            });
        }

        // Handle form submissions
        const routeBtn = document.getElementById('find-routes-btn');
        const smartBtn = document.getElementById('smart-route-btn');
        const saveTripBtn = document.getElementById('save-route-btn');
        const startInput = document.querySelector('#custom-trip input[placeholder*="Current location"]');
        let currentRouteDescription = '';

        async function calculateRoute(isSmart = false) {
            const waypointInputs = document.querySelectorAll('.waypoint-input');
            const startStr = startInput.value;
            const waypointsStr = Array.from(waypointInputs).map(i => i.value).filter(v => v.trim() !== '');

            if (!startStr || waypointsStr.length === 0) {
                alert('Please enter a starting point and at least one destination.');
                return;
            }

            const activeBtn = isSmart ? smartBtn : routeBtn;
            const originalHtml = activeBtn.innerHTML;
            activeBtn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Finding...';
            saveTripBtn.style.display = 'none'; // hide until route is successful

            try {
                // Combine all locations to geocode
                const allLocations = [startStr, ...waypointsStr];

                // Parallel Geocoding via Nominatim
                const fetchPromises = allLocations.map(loc =>
                    fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(loc)}`)
                        .then(r => r.json())
                );

                const geocodeResults = await Promise.all(fetchPromises);

                // Parse coordinates
                let validCoords = [];
                let validNames = [];
                for (let i = 0; i < geocodeResults.length; i++) {
                    const pos = geocodeResults[i];
                    if (pos && pos.length > 0) {
                        validCoords.push(L.latLng(pos[0].lat, pos[0].lon));
                        validNames.push(allLocations[i]);
                    } else {
                        alert(`Could not locate "${allLocations[i]}". Skip or change it.`);
                        return; // Stop if any fails
                    }
                }

                // --- SMART ROUTING LOGIC: NEAREST NEIGHBOR ---
                if (isSmart && validCoords.length > 2) {
                    let sortedCoords = [validCoords[0]];
                    let sortedNames = [validNames[0]];
                    let unsortedCoords = validCoords.slice(1);
                    let unsortedNames = validNames.slice(1);

                    let currentPoint = sortedCoords[0];

                    while (unsortedCoords.length > 0) {
                        let nearestIndex = 0;
                        let shortestDistance = Infinity;

                        for (let i = 0; i < unsortedCoords.length; i++) {
                            // Calculate straight-line Haversine distance
                            let dist = currentPoint.distanceTo(unsortedCoords[i]);
                            if (dist < shortestDistance) {
                                shortestDistance = dist;
                                nearestIndex = i;
                            }
                        }

                        // Push nearest neighbor and remove from unsorted pool
                        currentPoint = unsortedCoords[nearestIndex];
                        sortedCoords.push(currentPoint);
                        sortedNames.push(unsortedNames[nearestIndex]);

                        unsortedCoords.splice(nearestIndex, 1);
                        unsortedNames.splice(nearestIndex, 1);
                    }

                    // Apply the sorted array back
                    validCoords = sortedCoords;
                    validNames = sortedNames;

                    // Update UI inputs to reflect the new smart order
                    // The first input is the start, so we update from the second waypoint input onwards
                    for (let i = 0; i < waypointInputs.length; i++) {
                        if (i + 1 < validNames.length) { // Ensure we don't go out of bounds for validNames
                            waypointInputs[i].value = validNames[i + 1];
                        } else {
                            waypointInputs[i].value = ''; // Clear any extra inputs if smart route has fewer stops
                        }
                    }
                }

                // Clear previous route
                if (routingControl) routingMap.removeControl(routingControl);

                // Define Route via OSRM
                routingControl = L.Routing.control({
                    waypoints: validCoords,
                    routeWhileDragging: false,
                    showAlternatives: false,
                    fitSelectedRoutes: true,
                    lineOptions: {
                        styles: [{ color: '#6366f1', opacity: 0.8, weight: 6 }]
                    }
                }).addTo(routingMap);

                // Successfully calculated, prepare save data
                currentRouteDescription = validNames.join(' ➔ ');
                saveTripBtn.style.display = 'block';

            } catch (e) {
                console.error("Routing error:", e);
                alert("Error calculating route. Please check network connection.");
            } finally {
                activeBtn.innerHTML = originalHtml;
            }
        }

        if (routeBtn) {
            routeBtn.addEventListener('click', () => calculateRoute(false));
        }
        if (smartBtn) {
            smartBtn.addEventListener('click', () => calculateRoute(true));
        }

        // Saving the Trip
        if (saveTripBtn) {
            saveTripBtn.addEventListener('click', async () => {
                if (!currentRouteDescription) return;

                saveTripBtn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Saving...';
                try {
                    const priceEst = Math.floor(Math.random() * 5000) + 1000; // Mock budget
                    const res = await fetch(API_BASE + '/trips', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            title: "Custom Navigated Trip",
                            description: `Route: ${currentRouteDescription}`,
                            price: priceEst
                        })
                    });

                    if (res.ok) {
                        saveTripBtn.innerHTML = '<i class="ph ph-check"></i> Saved!';
                        setTimeout(() => {
                            saveTripBtn.innerHTML = '<i class="ph ph-floppy-disk"></i> Save Trip';
                        }, 2000);
                        // Reload trips dynamically so it's there
                        loadSavedTrips();
                    }
                } catch (err) {
                    console.error("Failed to save trip", err);
                    alert("Error saving your trip. Please DB connection.");
                    saveTripBtn.innerHTML = '<i class="ph ph-floppy-disk"></i> Save Trip';
                }
            });
        }
    }

    // === General Document Event Listeners (Delegated) ===
    document.addEventListener('click', async (e) => {
        const cityExploreBtn = e.target.closest('.city-explore-btn');
        if (cityExploreBtn) {
            exploreCity(cityExploreBtn.dataset.city);
            return;
        }

        // --- Live Location Logic ---
        const liveLocationBtn = e.target.closest('#live-location-btn');
        if (liveLocationBtn) {
            const destInput = document.getElementById('ai-destination');
            const originalHtml = liveLocationBtn.innerHTML;
            liveLocationBtn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Locating...';
            liveLocationBtn.disabled = true;

            if (!navigator.geolocation) {
                alert("Geolocation is not supported by your browser.");
                liveLocationBtn.innerHTML = originalHtml;
                liveLocationBtn.disabled = false;
                return;
            }

            navigator.geolocation.getCurrentPosition(async (position) => {
                const lat = position.coords.latitude;
                const lon = position.coords.longitude;

                try {
                    // Reverse geocode the coordinates to a city name using Nominatim
                    const reverseRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=10`);
                    if (!reverseRes.ok) throw new Error("Failed to reverse geocode");

                    const data = await reverseRes.json();

                    // Extract city, town, or village name
                    const city = data.address.city || data.address.town || data.address.village || data.address.county || "Unknown Location";
                    destInput.value = city;

                } catch (err) {
                    console.error("Live Location error:", err);
                    alert("Could not determine city name from location.");
                } finally {
                    liveLocationBtn.innerHTML = originalHtml;
                    liveLocationBtn.disabled = false;
                }

            }, (error) => {
                console.error("Error getting location:", error);
                alert("Location access denied or unavailable.");
                liveLocationBtn.innerHTML = originalHtml;
                liveLocationBtn.disabled = false;
            });
        }

        // Handle "View Map" clicks from Saved Trips
        const viewMapBtn = e.target.closest('.view-map-btn');
        if (viewMapBtn) {
            const routeStr = viewMapBtn.getAttribute('data-route');
            if (!routeStr) return;

            // Check if it's a Custom Navigated Trip (contains '➔')
            if (routeStr.includes('➔')) {
                // Parse "Route: City A ➔ City B ➔ City C"
                const cleanedStr = routeStr.replace('Route: ', '');
                const waypoints = cleanedStr.split('➔').map(s => s.trim());

                if (waypoints.length >= 2) {
                    // Navigate to the Custom Trip tab programmatically
                    document.querySelector('[data-target="custom-trip"]').click();

                    // Allow UI to transition before DOM manipulation
                    setTimeout(() => {
                        const startInput = document.querySelector('#custom-trip input[placeholder*="Current location"]');
                        const container = document.getElementById('waypoints-container');

                        // 1. Set Start
                        startInput.value = waypoints[0];

                        // 2. Clear existing waypoints
                        container.innerHTML = `
                            <div class="form-group waypoint-stop">
                                <label>Destination 1</label>
                                <div class="input-with-icon">
                                    <i class="ph ph-flag-checkered"></i>
                                    <input type="text" class="waypoint-input" placeholder="Stop 1">
                                </div>
                            </div>
                        `;
                        const firstWaypointInput = container.querySelector('.waypoint-input');
                        firstWaypointInput.value = waypoints[1];

                        // 3. Inject any additional waypoints
                        const addStopBtn = document.getElementById('add-stop-btn');
                        for (let i = 2; i < waypoints.length; i++) {
                            addStopBtn.click(); // Spawns a new input
                            const inputs = container.querySelectorAll('.waypoint-input');
                            inputs[inputs.length - 1].value = waypoints[i];
                        }

                        // 4. Trigger the route calculation
                        const routeBtn = document.getElementById('find-routes-btn');
                        if (routeBtn) {
                            // Add slight delay so the user registers the form filling out
                            setTimeout(() => routeBtn.click(), 500);
                        }
                    }, 400); // Wait for tab switch animation
                }
            } else {
                // It's an AI text trip. Just navigate to Map view as fallback
                document.querySelector('[data-target="map-view"]').click();
            }
        }

        // --- Day-by-Day Itinerary Modal Logic ---
        const modal = document.getElementById('itinerary-modal');
        const textArea = document.getElementById('itinerary-text');

        // Open Modal
        const openNotesBtn = e.target.closest('.open-itinerary-btn');
        if (openNotesBtn && modal) {
            const tripId = openNotesBtn.getAttribute('data-id');
            const currentNotes = decodeURIComponent(openNotesBtn.getAttribute('data-notes') || '');

            textArea.value = currentNotes; // Pre-fill
            modal.setAttribute('data-active-trip', tripId); // Bind ID
            modal.classList.add('active');
        }

        // Close Modal
        const closeBtn = e.target.closest('#close-itinerary-modal, #cancel-itinerary-btn');
        if (closeBtn && modal) {
            modal.classList.remove('active');
        }

        // Save Modal
        const saveNotesBtn = e.target.closest('#save-itinerary-btn');
        if (saveNotesBtn && modal) {
            const tripId = modal.getAttribute('data-active-trip');
            const newNotes = textArea.value;
            const originalHtml = saveNotesBtn.innerHTML;

            saveNotesBtn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Saving...';

            try {
                // Using PUT to update the trip record
                const res = await fetch(`${API_BASE}/trips/${tripId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ itinerary: newNotes })
                });

                if (res.ok) {
                    modal.classList.remove('active');
                    loadSavedTrips(); // Reload view
                } else {
                    alert('Error saving notes context.');
                }
            } catch (err) {
                console.error('Failed to save itinerary notes', err);
                alert('Database connection failed.');
            } finally {
                saveNotesBtn.innerHTML = originalHtml;
            }
        }
    });

    // Initial Data Load
    loadDashboardData();
    loadCurrencyRates();
});
