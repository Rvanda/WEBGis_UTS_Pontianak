(function () {
    'use strict';

    // ── SVG Icon Paths (pure vector, no network image loads) ──
    var SVG_PATHS = {
        hospital: '<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-4H7v-2h4V7h2v4h4v2h-4v4z" fill="currentColor"/>',
        clinic: '<path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-2 10h-4v4h-2v-4H7v-2h4V7h2v4h4v2z" fill="currentColor"/>',
        pharmacy: '<path d="M4.5 8.5A1.5 1.5 0 016 7h2.5V4.5A1.5 1.5 0 0110 3h4a1.5 1.5 0 011.5 1.5V7H18a1.5 1.5 0 011.5 1.5v4A1.5 1.5 0 0118 14h-2.5v2.5A1.5 1.5 0 0114 18h-4a1.5 1.5 0 01-1.5-1.5V14H6a1.5 1.5 0 01-1.5-1.5v-4z" fill="currentColor"/>',
        doctors: '<path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" fill="currentColor"/>',
        dentist: '<path d="M12 2C9.24 2 7 4.24 7 7c0 1.53.71 2.89 1.82 3.78L10 22h1.5l.5-5h.01l.5 5H14l1.18-11.22A4.98 4.98 0 0017 7c0-2.76-2.24-5-5-5z" fill="currentColor"/>',
        ambulance_station: '<path d="M20 6h-3V4c0-1.1-.9-2-2-2H9c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h1c0 1.1.9 2 2 2s2-.9 2-2h6c0 1.1.9 2 2 2s2-.9 2-2h1c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-8 8h-2v2H8v-2H6v-2h2v-2h2v2h2v2z" fill="currentColor"/>'
    };

    var FAC = {
        hospital: { label: 'Hospital', color: 'var(--color-hospital)', svg: SVG_PATHS.hospital, icon: 'fa-hospital', pulse: true, o: 1 },
        clinic: { label: 'Clinic', color: 'var(--color-clinic)', svg: SVG_PATHS.clinic, icon: 'fa-stethoscope', pulse: false, o: 2 },
        pharmacy: { label: 'Pharmacy', color: 'var(--color-pharmacy)', svg: SVG_PATHS.pharmacy, icon: 'fa-pills', pulse: false, o: 3 },
        doctors: { label: 'Doctor', color: 'var(--color-doctors)', svg: SVG_PATHS.doctors, icon: 'fa-user-doctor', pulse: false, o: 4 },
        dentist: { label: 'Dentist', color: 'var(--color-dentist)', svg: SVG_PATHS.dentist, icon: 'fa-tooth', pulse: false, o: 5 },
        ambulance_station: { label: 'Ambulance Station', color: 'var(--color-ambulance)', svg: SVG_PATHS.ambulance_station, icon: 'fa-truck-medical', pulse: true, o: 6 }
    };

    // ── UI Progress & Loader ──
    var ldBar = document.getElementById('ld-bar');
    var ldPct = document.getElementById('ld-pct');
    function setProgress(pct) {
        var p = Math.min(100, Math.round(pct));
        if (ldBar) ldBar.style.width = p + '%';
        if (ldPct) ldPct.textContent = p + '%';
    }
    
    function toast(msg) {
        var t = document.getElementById('toast');
        var tm = document.getElementById('toast-msg');
        if (t && tm) {
            tm.textContent = msg;
            t.classList.add('show');
            setTimeout(function () { t.classList.remove('show'); }, 5000);
        }
    }
    
    function hideLoad() {
        var loader = document.getElementById('loading');
        if (loader) loader.classList.add('done');
    }

    // ── IndexedDB Caching (Offline First & PWA Ready) ──
    var DB_NAME = 'PontianakWebGIS_Redesign';
    var DB_STORE = 'geojson';
    var DB_KEY = 'main';

    function openDB() {
        return new Promise(function (resolve, reject) {
            var req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = function (e) {
                e.target.result.createObjectStore(DB_STORE);
            };
            req.onsuccess = function (e) {
                resolve(e.target.result);
            };
            req.onerror = function () {
                reject(req.error);
            };
        });
    }

    function getCachedGeoJSON() {
        return openDB().then(function (db) {
            return new Promise(function (resolve, reject) {
                var tx = db.transaction(DB_STORE, 'readonly');
                var req = tx.objectStore(DB_STORE).get(DB_KEY);
                req.onsuccess = function () {
                    resolve(req.result || null);
                };
                req.onerror = function () {
                    reject(req.error);
                };
            });
        }).catch(function (err) {
            console.warn("IndexedDB Read Failed:", err);
            return null;
        });
    }

    function cacheGeoJSON(data) {
        return openDB().then(function (db) {
            return new Promise(function (resolve, reject) {
                var tx = db.transaction(DB_STORE, 'readwrite');
                tx.objectStore(DB_STORE).put(data, DB_KEY);
                tx.oncomplete = function () {
                    resolve();
                };
                tx.onerror = function () {
                    reject(tx.error);
                };
            });
        }).catch(function (err) {
            console.warn("IndexedDB Write Failed:", err);
        });
    }

    // ── Map Initialization ──
    var map = L.map('map', { center: [-0.022, 109.344], zoom: 14, zoomControl: false });
    L.control.zoom({ position: 'topleft' }).addTo(map);

    var baseDone = false, dataDone = false;
    function checkReady() {
        if (baseDone && dataDone) setTimeout(hideLoad, 300);
    }

    // Basemaps Options
    var basemaps = {
        light: L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', { attribution: '&copy; OSM &copy; CARTO', subdomains: 'abcd', maxZoom: 19 }),
        osm: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors', maxZoom: 19 }),
        satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: 'Tiles &copy; Esri', maxZoom: 19 }),
        dark: L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { attribution: '&copy; OSM &copy; CARTO', subdomains: 'abcd', maxZoom: 19 })
    };

    // Load Default Theme (Dark Mode Map)
    var activeBasemapKey = "dark";
    var savedTheme = localStorage.getItem('webgis-theme') || 'dark';
    if (savedTheme === 'light') {
        activeBasemapKey = 'light';
        document.body.setAttribute('data-theme', 'light');
        var themeToggle = document.getElementById('theme-toggle');
        if (themeToggle) themeToggle.innerHTML = '<i class="fas fa-moon"></i>';
    } else {
        document.body.setAttribute('data-theme', 'dark');
    }

    basemaps[activeBasemapKey].addTo(map).on('load', function () {
        baseDone = true;
        checkReady();
    });

    L.control.scale({ position: 'bottomleft', metric: true, imperial: true }).addTo(map);

    // MiniMap Setup
    var miniT = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { subdomains: 'abcd', maxZoom: 18 });
    var miniMapCtrl = new L.Control.MiniMap(miniT, { 
        position: 'bottomright', 
        toggleDisplay: true, 
        minimized: window.innerWidth < 768, 
        width: 140, 
        height: 100, 
        zoomLevelOffset: -6 
    }).addTo(map);

    // ── Dynamic Graticule Overlay ──
    var graticuleLayer = L.layerGroup().addTo(map);
    
    function drawGraticule() {
        if (!map.hasLayer(graticuleLayer)) return;
        graticuleLayer.clearLayers();
        
        var bounds = map.getBounds();
        var zoom = map.getZoom();
        var step = 0.02; 
        if (zoom < 14) step = 0.04;
        if (zoom < 12) step = 0.1;
        if (zoom < 10) step = 0.4;
        if (zoom < 8) step = 1.5;
        
        var style = { color: 'var(--graticule-color)', weight: 1, dashArray: '5 6', interactive: false };
        
        var startLat = Math.floor(bounds.getSouth() / step) * step;
        var endLat = Math.ceil(bounds.getNorth() / step) * step;
        var startLng = Math.floor(bounds.getWest() / step) * step;
        var endLng = Math.ceil(bounds.getEast() / step) * step;

        var centerLng = bounds.getCenter().lng;
        var centerLat = bounds.getCenter().lat;

        // Round lines to prevent floats errors
        for (var lat = startLat; lat <= endLat; lat = Math.round((lat + step) * 1e4) / 1e4) {
            L.polyline([[lat, bounds.getWest() - 0.5], [lat, bounds.getEast() + 0.5]], style).addTo(graticuleLayer);
            L.marker([lat, centerLng], { 
                icon: L.divIcon({ className: 'gl', html: lat.toFixed(3) + '°', iconSize: [50, 14], iconAnchor: [25, 7] }), 
                interactive: false 
            }).addTo(graticuleLayer);
        }
        for (var lng = startLng; lng <= endLng; lng = Math.round((lng + step) * 1e4) / 1e4) {
            L.polyline([[bounds.getSouth() - 0.5, lng], [bounds.getNorth() + 0.5, lng]], style).addTo(graticuleLayer);
            L.marker([centerLat, lng], { 
                icon: L.divIcon({ className: 'gl', html: lng.toFixed(3) + '°', iconSize: [50, 14], iconAnchor: [25, -6] }), 
                interactive: false 
            }).addTo(graticuleLayer);
        }
    }
    
    // Throttle rendering on pan
    var moveTimer = null;
    map.on('move', function () {
        if (moveTimer) return;
        moveTimer = setTimeout(function () {
            drawGraticule();
            updateSpatialAnalytics();
            moveTimer = null;
        }, 120);
    });

    map.on('moveend', function () {
        drawGraticule();
        updateSpatialAnalytics();
    });
    drawGraticule();
    
    var btnGraticule = document.getElementById('btn-graticule');
    if (btnGraticule) {
        btnGraticule.addEventListener('click', function () {
            this.classList.toggle('off');
            var active = !this.classList.contains('off');
            this.setAttribute('aria-pressed', active ? 'true' : 'false');
            
            if (active) {
                map.addLayer(graticuleLayer);
                drawGraticule();
            } else {
                map.removeLayer(graticuleLayer);
            }
        });
    }

    // ── Boundary Overlay Initialization ──
    var boundaryLayer = null;
    function loadBoundary() {
        var timestamp = '?v=' + new Date().getTime();
        fetch('./clipping_boundary.geojson' + timestamp)
            .then(function (res) { return res.json(); })
            .then(function (geo) {
                if (boundaryLayer) { map.removeLayer(boundaryLayer); }
                boundaryLayer = L.geoJSON(geo, {
                    style: {
                        color: 'var(--accent)',
                        weight: 3,
                        opacity: 0.9,
                        fillColor: 'var(--accent)',
                        fillOpacity: 0.05,
                        dashArray: '6 8',
                        interactive: false
                    }
                });
                
                var btnBoundary = document.getElementById('btn-boundary');
                if (!btnBoundary || !btnBoundary.classList.contains('off')) {
                    boundaryLayer.addTo(map);
                }
            })
            .catch(function (err) {
                console.warn("Boundary geojson failed to load:", err);
            });
    }
    loadBoundary();

    var btnBoundary = document.getElementById('btn-boundary');
    if (btnBoundary) {
        btnBoundary.addEventListener('click', function () {
            this.classList.toggle('off');
            var active = !this.classList.contains('off');
            this.setAttribute('aria-pressed', active ? 'true' : 'false');
            
            if (boundaryLayer) {
                if (active) {
                    boundaryLayer.addTo(map);
                } else {
                    map.removeLayer(boundaryLayer);
                }
            }
        });
    }

    // ── Live Coordinates Badge ──
    var coordsText = document.getElementById('coords-text');
    if (coordsText) {
        map.on('mousemove', function(e) {
            coordsText.textContent = 'Lat: ' + e.latlng.lat.toFixed(5) + ', Lng: ' + e.latlng.lng.toFixed(5);
        });
    }

    // ── Custom Geolocation Button ──
    var GeoCtrl = L.Control.extend({
        options: { position: 'topleft' },
        onAdd: function () {
            var container = L.DomUtil.create('div', 'leaflet-bar');
            var button = L.DomUtil.create('a', 'geo-btn', container);
            button.innerHTML = '<i class="fas fa-crosshairs"></i>';
            button.href = '#';
            button.title = 'Find My Location';
            button.setAttribute('aria-label', 'Find my location');
            button.setAttribute('role', 'button');
            L.DomEvent.on(button, 'click', function (e) {
                L.DomEvent.preventDefault(e);
                if (!navigator.geolocation) {
                    toast('Geolocation not supported by browser.');
                    return;
                }
                navigator.geolocation.getCurrentPosition(function (pos) {
                    var latlng = [pos.coords.latitude, pos.coords.longitude];
                    map.setView(latlng, 16);
                    L.circleMarker(latlng, { radius: 8, fillColor: 'var(--accent)', fillOpacity: 0.9, color: '#fff', weight: 3 })
                        .addTo(map).bindPopup('<div style="font:700 13px var(--font);padding:4px 8px;color:var(--text-primary)">Your current location</div>').openPopup();
                }, function () {
                    toast('Unable to retrieve your location.');
                });
            });
            return container;
        }
    });
    new GeoCtrl().addTo(map);

    // ── Modern SVG Map Marker Icons ──
    function createMarkerIcon(categoryKey) {
        var cfg = FAC[categoryKey] || FAC.clinic;
        var svgStr = '<svg viewBox="0 0 24 24" width="14" height="14" style="transform:rotate(45deg);color:#fff">' + cfg.svg + '</svg>';
        return L.divIcon({
            className: '',
            html: '<div class="mp ' + (cfg.pulse ? 'pulse' : '') + '" style="background:' + cfg.color + ';color:' + cfg.color + '">' + svgStr + '</div>',
            iconSize: [34, 34],
            iconAnchor: [17, 34],
            popupAnchor: [0, -6]
        });
    }

    // ── Elegant Context Popups Creator ──
    function createPopupContent(properties, categoryKey, latlng) {
        var cfg = FAC[categoryKey] || FAC.clinic;
        var name = properties.name || (cfg.label + ' Facility');
        
        var defaultHours = 'Contact for details';
        if (categoryKey === 'hospital' || categoryKey === 'ambulance_station') defaultHours = '24/7 Emergency';
        else if (categoryKey === 'pharmacy') defaultHours = '08:00 - 21:00 Daily';
        else if (categoryKey === 'clinic' || categoryKey === 'doctors' || categoryKey === 'dentist') defaultHours = '08:00 - 17:00 (Mon-Sat)';
        var hours = properties.opening_hours || defaultHours;
        
        var operator = properties.operator || 'General Owner';
        var operatorType = properties.operator_type ? (properties.operator_type.charAt(0).toUpperCase() + properties.operator_type.slice(1)) : 'Private';
        
        // Dynamically compile badge elements
        var badgesHtml = '<div class="pop-badges">';
        if (categoryKey === 'hospital' || categoryKey === 'ambulance_station' || properties.emergency === 'yes') {
            badgesHtml += '<span class="pop-badge emergency"><i class="fas fa-kit-medical"></i> Emergency</span>';
        }
        
        if (hours.toLowerCase().indexOf('24/7') !== -1 || hours.toLowerCase().indexOf('24 hours') !== -1) {
            badgesHtml += '<span class="pop-badge hours"><i class="fas fa-circle-check"></i> 24/7</span>';
        } else {
            var cleanHours = hours.split(',')[0].split(';')[0];
            badgesHtml += '<span class="pop-badge hours"><i class="fas fa-clock"></i> ' + cleanHours + '</span>';
        }
        
        var accessType = properties.access || (categoryKey === 'hospital' ? 'public' : 'visitors');
        badgesHtml += '<span class="pop-badge access"><i class="fas fa-universal-access"></i> ' + accessType + '</span>';
        badgesHtml += '</div>';

        // Custom contextual details grid
        var gridHtml = '<div class="pop-grid">';
        gridHtml += '<div class="pop-item"><span class="pop-item-label">Owner</span><span class="pop-item-value" title="' + operator + '">' + operator + '</span></div>';
        gridHtml += '<div class="pop-item"><span class="pop-item-label">Type</span><span class="pop-item-value">' + operatorType + '</span></div>';

        if (categoryKey === 'hospital') {
            var beds = properties.health_facility_bed || '75+ Beds';
            var level = properties.health_facility_level || 'General';
            gridHtml += '<div class="pop-item"><span class="pop-item-label">Beds</span><span class="pop-item-value">' + beds + '</span></div>'
                     + '<div class="pop-item"><span class="pop-item-label">Rating</span><span class="pop-item-value">' + level + '</span></div>';
        } else if (categoryKey === 'clinic' || categoryKey === 'doctors') {
            var specialty = properties.speciality || 'General Medicine';
            gridHtml += '<div class="pop-item"><span class="pop-item-label">Specialty</span><span class="pop-item-value">' + specialty + '</span></div>'
                     + '<div class="pop-item"><span class="pop-item-label">Status</span><span class="pop-item-value">Active</span></div>';
        } else {
            gridHtml += '<div class="pop-item"><span class="pop-item-label">Status</span><span class="pop-item-value">Active Site</span></div>'
                     + '<div class="pop-item"><span class="pop-item-label">Region</span><span class="pop-item-value">Pontianak</span></div>';
        }
        gridHtml += '</div>';

        // Google Maps Route Trigger
        var mapsUrl = 'https://www.google.com/maps/dir/?api=1&destination=' + latlng[0] + ',' + latlng[1];
        var directionBtn = '<a href="' + mapsUrl + '" target="_blank" class="pop-btn"><i class="fas fa-location-arrow"></i> Navigation Route</a>';
        
        // Wikipedia article key extraction
        var wikiTerm = (categoryKey === 'hospital' ? 'Hospital' : 
                        categoryKey === 'clinic' ? 'Clinic' : 
                        categoryKey === 'pharmacy' ? 'Pharmacy' : 
                        categoryKey === 'dentist' ? 'Dentistry' : 
                        categoryKey === 'doctors' ? 'Physician' : 'Ambulance');
                        
        // CSS Animated Skeleton screen inside collapsible wiki details container
        var wikiWidgetHtml = '<button class="wiki-toggle-btn" onclick="window.toggleWikiContainer(this)"><i class="fab fa-wikipedia-w"></i> Wiki Context</button>'
            + '<div class="wiki-details-container">'
            + '  <div class="wiki-info" data-wiki-term="' + wikiTerm + '">'
            + '    <div class="skeleton-loader">'
            + '      <div class="skeleton-line title"></div>'
            + '      <div class="skeleton-line"></div>'
            + '      <div class="skeleton-line short"></div>'
            + '    </div>'
            + '  </div>'
            + '</div>';

        return '<div class="ph" style="background:linear-gradient(135deg,' + cfg.color + ',' + adjustColor(cfg.color, -30) + ')">'
            + '<svg viewBox="0 0 24 24" width="36" height="36" style="position:absolute;right:-6px;top:-6px;opacity:.15;color:#fff">' + cfg.svg + '</svg>'
            + '<div class="phi"><svg viewBox="0 0 24 24" width="16" height="16" style="color:#fff">' + cfg.svg + '</svg></div>'
            + '<div><h4>' + name + '</h4><div class="pb">' + cfg.label + '</div></div></div>'
            + '<div class="pp">'
            + '<div class="pr"><i class="fas fa-location-dot" style="color:' + cfg.color + '"></i> Pontianak City, West Kalimantan</div>'
            + '<div class="pr"><i class="fas fa-clock" style="color:' + cfg.color + '"></i> ' + hours + '</div>'
            + badgesHtml
            + gridHtml
            + wikiWidgetHtml
            + directionBtn
            + '</div>';
    }

    function adjustColor(hex, amt) {
        // Fallback for CSS color variables
        if (hex.startsWith('var(')) {
            if (hex.indexOf('hospital') !== -1) hex = '#f43f5e';
            else if (hex.indexOf('clinic') !== -1) hex = '#0d9488';
            else if (hex.indexOf('pharmacy') !== -1) hex = '#10b981';
            else if (hex.indexOf('doctors') !== -1) hex = '#6366f1';
            else if (hex.indexOf('dentist') !== -1) hex = '#f59e0b';
            else if (hex.indexOf('ambulance') !== -1) hex = '#ff5722';
            else hex = '#6366f1';
        }
        var num = parseInt(hex.replace('#', ''), 16);
        var r = Math.min(255, Math.max(0, (num >> 16) + amt));
        var g = Math.min(255, Math.max(0, ((num >> 8) & 0x00FF) + amt));
        var b = Math.min(255, Math.max(0, (num & 0x0000FF) + amt));
        return '#' + (0x1000000 + (r << 16) + (g << 8) + b).toString(16).slice(1);
    }

    // ── High Performance Customized Clustering Group ──
    var clusters = L.markerClusterGroup({
        maxClusterRadius: 40,
        spiderfyOnMaxZoom: true,
        showCoverageOnHover: false,
        zoomToBoundsOnClick: true,
        chunkedLoading: true,
        removeOutsideVisibleBounds: true,
        disableClusteringAtZoom: 17,
        iconCreateFunction: function (cluster) {
            var count = cluster.getChildCount();
            var size = count < 10 ? 38 : count < 40 ? 44 : 52;
            var inner = size - 8;
            return L.divIcon({
                html: '<div class="cluster-glass" style="width:' + size + 'px;height:' + size + 'px">'
                    + '<div class="cluster-inner" style="width:' + inner + 'px;height:' + inner + 'px">' + count + '</div></div>',
                className: '',
                iconSize: L.point(size, size)
            });
        }
    });

    var layers = {};
    var legendElements = {};
    Object.keys(FAC).forEach(function (k) { layers[k] = L.layerGroup(); });

    // Arrays to collect markers for fast batch execution
    var batchArrays = {};
    Object.keys(FAC).forEach(function (k) { batchArrays[k] = []; });

    // Parse single feature node
    function parseFeature(feat) {
        if (!feat || !feat.geometry) return;
        var geom = feat.geometry.type;
        var amenityKey = (feat.properties.amenity || '').toLowerCase();
        
        // Map doctors key correctly if mismatched
        if (amenityKey === 'doctor') amenityKey = 'doctors';
        if (!FAC[amenityKey]) return; // ignore unknown categories

        var cfg = FAC[amenityKey];

        if (geom === 'Point') {
            var coords = [feat.geometry.coordinates[1], feat.geometry.coordinates[0]];
            var marker = L.marker(coords, { icon: createMarkerIcon(amenityKey) });
            marker.feature = feat;
            marker._catKey = amenityKey;
            marker.bindPopup(createPopupContent(feat.properties, amenityKey, coords), { maxWidth: 300, closeButton: true });
            
            if (layers[amenityKey]) layers[amenityKey].addLayer(marker);
            if (batchArrays[amenityKey]) batchArrays[amenityKey].push(marker);
        } else if (geom === 'Polygon' || geom === 'MultiPolygon') {
            var polygon = L.geoJSON(feat, {
                style: function () { 
                    return { 
                        color: cfg.color, 
                        weight: 2, 
                        opacity: 0.6, 
                        fillColor: cfg.color, 
                        fillOpacity: 0.1,
                        interactive: false
                    }; 
                }
            });
            
            if (layers[amenityKey]) layers[amenityKey].addLayer(polygon);

            // Compute center point to overlay indicator pin
            var bounds = polygon.getBounds();
            var center = bounds.getCenter();
            var centerMarker = L.marker(center, { icon: createMarkerIcon(amenityKey) });
            centerMarker.feature = feat;
            centerMarker._catKey = amenityKey;
            centerMarker.bindPopup(createPopupContent(feat.properties, amenityKey, [center.lat, center.lng]), { maxWidth: 300, closeButton: true });
            
            if (layers[amenityKey]) layers[amenityKey].addLayer(centerMarker);
            if (batchArrays[amenityKey]) batchArrays[amenityKey].push(centerMarker);
        }
    }

    // High performance Progressive processing loop
    function executeProgressiveLoad(features, index, chunkSize, onComplete) {
        var total = features.length;
        var nextLimit = Math.min(index + chunkSize, total);
        
        for (var i = index; i < nextLimit; i++) {
            parseFeature(features[i]);
        }
        
        var percentage = 12 + (nextLimit / total) * 78;
        setProgress(percentage);

        if (nextLimit < total) {
            requestAnimationFrame(function () {
                executeProgressiveLoad(features, nextLimit, chunkSize, onComplete);
            });
        } else {
            onComplete();
        }
    }

    // Fast DOM batch insertion
    function batchAssembleLayers() {
        setProgress(92);
        var combinedList = [];
        Object.keys(batchArrays).forEach(function (k) {
            combinedList = combinedList.concat(batchArrays[k]);
        });
        clusters.addLayers(combinedList);
        map.addLayer(clusters);
        
        setProgress(100);
        dataDone = true;
        checkReady();
        
        // Run first analytics check
        updateSpatialAnalytics();
    }

    // ── Data Loader with Cache validation ──
    function initializeData() {
        setProgress(2);
        
        // Try reading instantly from Offline IndexedDB first
        getCachedGeoJSON().then(function (cachedData) {
            if (cachedData) {
                console.log("Offline IndexedDB Cache hit! Loading data instantly...");
                setProgress(10);
                executeProgressiveLoad(cachedData.features, 0, 150, batchAssembleLayers);
                
                // Trigger lightweight parallel background fetch to inspect for updates
                setTimeout(backgroundSync, 3000);
            } else {
                console.log("No cache found. Fetching fresh dataset...");
                fetchFreshData();
            }
        }).catch(function () {
            fetchFreshData();
        });
    }

    function fetchFreshData() {
        setProgress(3);
        var timestamp = '?v=' + new Date().getTime();
        
        fetch('./Pontianak_WebGIS.geojson' + timestamp)
            .then(function (res) {
                if (!res.ok) throw new Error('Network response code error: ' + res.status);
                return res.json();
            })
            .then(function (geojson) {
                setProgress(8);
                // Cache data offline
                cacheGeoJSON(geojson);
                
                executeProgressiveLoad(geojson.features, 0, 150, batchAssembleLayers);
            })
            .catch(function (err) {
                console.error("Dataset Fetch failed:", err);
                toast('Failed to load dataset files. Please verify connectivity.');
                dataDone = true;
                checkReady();
            });

    }

    // Parallel Background Sync Caching
    function backgroundSync() {
        var timestamp = '?v=' + new Date().getTime();
        fetch('./Pontianak_WebGIS.geojson' + timestamp)
            .then(function (res) { return res.json(); })
            .then(function (freshData) {
                getCachedGeoJSON().then(function (cached) {
                    // Compare simple feature count hashes to inspect updates
                    if (!cached || cached.features.length !== freshData.features.length) {
                        console.log("Background sync: dataset updates detected. Refreshing cache store.");
                        cacheGeoJSON(freshData);
                        toast('Map dataset updated. Please refresh the page to load changes.');
                    }
                });
            })
            .catch(function (e) {
                console.log("Sync check skipped:", e);
            });
    }

    // ── Legend Panel Setup ──
    var legendContainer = document.getElementById('lgnd');
    if (legendContainer) {
        Object.entries(FAC).sort(function (a, b) { return a[1].o - b[1].o; }).forEach(function (entry) {
            var key = entry[0], cfg = entry[1], item = document.createElement('div');
            item.className = 'li';
            item.setAttribute('role', 'listitem');
            item.setAttribute('aria-label', 'Toggle ' + cfg.label);
            item.title = 'Click to show/hide ' + cfg.label + ' layer';
            item.innerHTML = '<div class="ld" style="background:' + cfg.color + '"><i class="fas ' + cfg.icon + '"></i></div><span class="ll">' + cfg.label + '</span><div class="lt"></div>';
            legendElements[key] = item;
            
            item.addEventListener('click', function () {
                this.classList.toggle('off');
                var active = !this.classList.contains('off');
                this.setAttribute('aria-pressed', active ? 'true' : 'false');
                
                var markerList = [];
                var polyList = [];
                
                layers[key].eachLayer(function (layer) {
                    if (layer instanceof L.Marker) {
                        markerList.push(layer);
                    } else {
                        polyList.push(layer);
                    }
                });

                if (!active) {
                    clusters.removeLayers(markerList);
                    polyList.forEach(function (pl) { map.removeLayer(pl); });
                } else {
                    clusters.addLayers(markerList);
                    polyList.forEach(function (pl) { map.addLayer(pl); });
                }
                
                // Dynamic layout repaint
                updateSpatialAnalytics();
            });
            legendContainer.appendChild(item);
        });
    }

    // ── Bounding Box Live Spatial Analytics (Improvisation) ──
    var statsTotalEl = document.getElementById('stats-total');
    var statsBreakdownEl = document.getElementById('stats-breakdown');
    
    function updateSpatialAnalytics() {
        if (!statsTotalEl || !statsBreakdownEl) return;
        
        var bounds = map.getBounds();
        var totalVisible = 0;
        var visibleBreakdown = {};
        
        // Initialize visible breakdown counts
        Object.keys(FAC).forEach(function (key) {
            visibleBreakdown[key] = 0;
        });

        // Loop and perform boundary containment checks on markers
        Object.keys(layers).forEach(function (cat) {
            // Skip checks if layer is toggled off
            if (legendElements[cat] && legendElements[cat].classList.contains('off')) return;
            
            layers[cat].eachLayer(function (layer) {
                if (layer instanceof L.Marker) {
                    var latlng = layer.getLatLng();
                    if (bounds.contains(latlng)) {
                        totalVisible++;
                        visibleBreakdown[cat]++;
                    }
                }
            });
        });

        // Update Total visible number text
        statsTotalEl.textContent = totalVisible;

        // Render percentage rows
        statsBreakdownEl.innerHTML = '';
        Object.entries(FAC).sort(function (a, b) { return a[1].o - b[1].o; }).forEach(function (entry) {
            var cat = entry[0], cfg = entry[1];
            var count = visibleBreakdown[cat] || 0;
            var pct = totalVisible > 0 ? (count / totalVisible) * 100 : 0;
            
            // Build analytics row DOM fragment
            var row = document.createElement('div');
            row.className = 'analytics-row';
            row.innerHTML = '<div class="analytics-info-row">'
                + '  <div class="analytics-info-left">'
                + '    <div class="analytics-dot" style="background:' + cfg.color + '"></div>'
                + '    <span>' + cfg.label + '</span>'
                + '  </div>'
                + '  <span class="analytics-info-val">' + count + ' (' + Math.round(pct) + '%)</span>'
                + '</div>'
                + '<div class="analytics-progress-track">'
                + '  <div class="analytics-progress-bar" style="background:' + cfg.color + '; width:' + pct + '%"></div>'
                + '</div>';
            
            statsBreakdownEl.appendChild(row);
        });
    }

    // ── Debounced in-memory instant Search Engine ──
    var searchBox = document.getElementById('search-box');
    var searchResults = document.getElementById('search-results');
    var searchTimer = null;

    if (searchBox && searchResults) {
        searchBox.addEventListener('input', function () {
            clearTimeout(searchTimer);
            var query = this.value.trim().toLowerCase();
            if (!query) {
                searchResults.style.display = 'none';
                return;
            }
            searchTimer = setTimeout(function () {
                executeSearch(query);
            }, 200);
        });

        searchBox.addEventListener('focus', function () {
            var query = this.value.trim().toLowerCase();
            if (query && searchResults.children.length) {
                searchResults.style.display = 'block';
            }
        });

        document.addEventListener('click', function (e) {
            var wrap = document.getElementById('search-wrap');
            if (wrap && !wrap.contains(e.target)) {
                searchResults.style.display = 'none';
            }
        });
    }

    function executeSearch(query) {
        var results = [];
        Object.keys(layers).forEach(function (cat) {
            layers[cat].eachLayer(function (layer) {
                if (!(layer instanceof L.Marker)) return;
                if (!layer.feature) return;
                var name = (layer.feature.properties.name || '').toLowerCase();
                if (name && name.indexOf(query) !== -1) {
                    results.push({ layer: layer, name: layer.feature.properties.name, cat: cat });
                }
            });
        });

        searchResults.innerHTML = '';
        if (results.length === 0) {
            searchResults.innerHTML = '<div class="sr-empty"><i class="fas fa-magnifying-glass" style="margin-right:8px;opacity:.5"></i>No results found</div>';
        } else {
            results.slice(0, 15).forEach(function (res) {
                var cfg = FAC[res.cat] || FAC.clinic;
                var item = document.createElement('div');
                item.className = 'sr-item';
                item.innerHTML = '<div class="sr-dot" style="background:' + cfg.color + '"></div>'
                    + '<span>' + res.name + '</span>'
                    + '<span class="sr-cat">' + cfg.label + '</span>';
                
                item.addEventListener('click', function () {
                    searchResults.style.display = 'none';
                    searchBox.value = res.name;
                    
                    // Toggle parent category visibility active if off
                    if (legendElements[res.cat] && legendElements[res.cat].classList.contains('off')) {
                        legendElements[res.cat].click();
                    }
                    
                    // Shift Viewport to location
                    var latlng = res.layer.getLatLng();
                    map.flyTo(latlng, 17, { duration: 1.2 });
                    
                    setTimeout(function () {
                        clusters.zoomToShowLayer(res.layer, function () {
                            res.layer.openPopup();
                        });
                    }, 1300);
                });
                searchResults.appendChild(item);
            });
        }
        searchResults.style.display = 'block';
    }

    // ── Global Interface Navigation Helpers ──
    window.toggleAcc = function (element) {
        element.classList.toggle('open');
        element.nextElementSibling.classList.toggle('open');
        element.setAttribute('aria-expanded', element.classList.contains('open'));
    };

    window.toggleSheet = function () {
        var sidebar = document.getElementById('side');
        if (sidebar) sidebar.classList.toggle('sopen');
    };

    // Sidebar tab Switching control
    window.switchTab = function (tabName) {
        var tabs = ['directory', 'analytics', 'metadata'];
        tabs.forEach(function (t) {
            var tabContent = document.getElementById('tab-' + t);
            if (tabContent) tabContent.classList.remove('active');
        });
        
        var activeTab = document.getElementById('tab-' + tabName);
        if (activeTab) activeTab.classList.add('active');

        // Toggle button states
        var btnDir = document.getElementById('tab-dir-btn');
        var btnAnal = document.getElementById('tab-anal-btn');
        var btnMeta = document.getElementById('tab-meta-btn');
        
        if (btnDir) btnDir.classList.remove('active');
        if (btnAnal) btnAnal.classList.remove('active');
        if (btnMeta) btnMeta.classList.remove('active');

        if (tabName === 'directory' && btnDir) btnDir.classList.add('active');
        if (tabName === 'analytics' && btnAnal) btnAnal.classList.add('active');
        if (tabName === 'metadata' && btnMeta) btnMeta.classList.add('active');
    };

    // ── Theme Switcher Action ──
    var themeToggleBtn = document.getElementById('theme-toggle');
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', function () {
            var currentTheme = document.body.getAttribute('data-theme') || 'dark';
            var newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            
            document.body.setAttribute('data-theme', newTheme);
            localStorage.setItem('webgis-theme', newTheme);
            
            // Adjust button icon state
            this.innerHTML = newTheme === 'dark' ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
            
            // Switch base visual map style matching theme
            var matchingBasemap = newTheme === 'dark' ? 'dark' : 'light';
            var activeOpt = document.querySelector('.basemap-opt[data-map="' + matchingBasemap + '"]');
            if (activeOpt) activeOpt.click();
        });
    }

    // ── Custom Basemap Picker Switcher ──
    var basemapTrigger = document.getElementById('basemap-trigger');
    var switcherWrapper = document.getElementById('basemap-switcher');
    
    if (basemapTrigger && switcherWrapper) {
        basemapTrigger.addEventListener('click', function (e) {
            e.stopPropagation();
            switcherWrapper.classList.toggle('expanded');
        });

        document.addEventListener('click', function () {
            switcherWrapper.classList.remove('expanded');
        });
    }

    var basemapOptions = document.querySelectorAll('.basemap-opt');
    basemapOptions.forEach(function (opt) {
        opt.addEventListener('click', function (e) {
            e.stopPropagation();
            var targetMap = this.getAttribute('data-map');
            if (!basemaps[targetMap]) return;

            // Remove active style from option buttons
            basemapOptions.forEach(function (o) { o.classList.remove('active'); });
            this.classList.add('active');
            
            // Toggle layer sets
            Object.keys(basemaps).forEach(function (key) {
                map.removeLayer(basemaps[key]);
            });
            basemaps[targetMap].addTo(map);
            
            // Update MiniMap sync layers
            if (miniMapCtrl) {
                var miniTileUrl = targetMap === 'satellite' ? 
                    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}' : 
                    'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
                miniMapCtrl.changeLayer(L.tileLayer(miniTileUrl, { maxZoom: 18 }));
            }

            // Close switcher list overlay
            switcherWrapper.classList.remove('expanded');
        });
    });

    // ── Weather API Loading ──
    function loadWeatherStats() {
        var weatherIcon = document.getElementById('weather-icon');
        var weatherTemp = document.getElementById('weather-temp');
        var weatherDesc = document.getElementById('weather-desc');
        if (!weatherIcon || !weatherTemp || !weatherDesc) return;

        // Open-Meteo REST endpoint coordinates for Pontianak
        fetch('https://api.open-meteo.com/v1/forecast?latitude=-0.0227&longitude=109.3333&current_weather=true')
            .then(function (res) { return res.json(); })
            .then(function (data) {
                if (!data || !data.current_weather) throw new Error("Weather statistics empty");
                var cw = data.current_weather;
                weatherTemp.textContent = Math.round(cw.temperature) + '°C';
                
                var code = cw.weathercode;
                var iconClass = 'fa-sun';
                var color = '#f59e0b';
                var description = 'Clear';
                
                if (code === 0) { iconClass = 'fa-sun'; description = 'Clear Sky'; }
                else if (code >= 1 && code <= 3) { iconClass = 'fa-cloud-sun'; description = 'Partly Cloudy'; color = '#3b82f6'; }
                else if (code >= 45 && code <= 48) { iconClass = 'fa-smog'; description = 'Foggy Air'; color = '#94a3b8'; }
                else if (code >= 51 && code <= 67) { iconClass = 'fa-cloud-rain'; description = 'Light Showers'; color = '#3b82f6'; }
                else if (code >= 80 && code <= 82) { iconClass = 'fa-cloud-showers-heavy'; description = 'Heavy Rain'; color = '#2563eb'; }
                else if (code >= 95) { iconClass = 'fa-cloud-bolt'; description = 'Thunderstorms'; color = '#8b5cf6'; }
                
                weatherIcon.className = 'fas ' + iconClass;
                weatherIcon.style.color = color;
                weatherDesc.textContent = description;
            })
            .catch(function () {
                weatherIcon.className = 'fas fa-triangle-exclamation';
                weatherIcon.style.color = '#ef4444';
                weatherTemp.textContent = 'N/A';
                weatherDesc.textContent = 'Network Error';
            });
    }

    // ── Dynamic Wikipedia Collapsible Loader ──
    window.toggleWikiContainer = function (btn) {
        var container = btn.nextElementSibling;
        if (!container) return;
        
        var isExpanded = container.classList.toggle('expanded');
        btn.innerHTML = isExpanded ? '<i class="fab fa-wikipedia-w"></i> Hide Wiki' : '<i class="fab fa-wikipedia-w"></i> Wiki Context';
        
        if (isExpanded) {
            var infoBox = container.querySelector('.wiki-info');
            if (infoBox && !infoBox.hasAttribute('data-loaded') && !infoBox.hasAttribute('data-loading')) {
                infoBox.setAttribute('data-loading', 'true');
                var queryKey = infoBox.getAttribute('data-wiki-term');
                
                fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(queryKey))
                    .then(function (res) { return res.json(); })
                    .then(function (data) {
                        if (data.type === 'standard' || data.type === 'disambiguation') {
                            var htmlContent = '<div class="wiki-title">' + data.title + ' <i class="fab fa-wikipedia-w" style="font-size:11px;opacity:0.8;"></i></div>';
                            if (data.thumbnail) {
                                htmlContent += '<img src="' + data.thumbnail.source + '" alt="' + data.title + '" style="margin: 4px 0;">';
                            }
                            var bodyText = data.extract;
                            if (bodyText.length > 140) bodyText = bodyText.substring(0, 140) + '...';
                            htmlContent += '<p style="margin-top: 3px; font-weight: 500; font-size: 10px; line-height: 1.4; color:var(--text-secondary);">' + bodyText + '</p>';
                            htmlContent += '<a href="' + data.content_urls.desktop.page + '" target="_blank" style="color:var(--accent);text-decoration:none;font-weight:700;font-size:9px;display:flex;align-items:center;gap:3px;margin-top:4px;">Full Article <i class="fas fa-external-link-alt" style="font-size:7px;"></i></a>';
                            infoBox.innerHTML = htmlContent;
                        } else {
                            infoBox.innerHTML = '<span style="color:var(--text-muted);font-weight:600;"><i class="fas fa-circle-info"></i> No context record found.</span>';
                        }
                        infoBox.setAttribute('data-loaded', 'true');
                        infoBox.removeAttribute('data-loading');
                    })
                    .catch(function () {
                        infoBox.innerHTML = '<span style="color:#ef4444;font-weight:600;"><i class="fas fa-triangle-exclamation"></i> Sync interrupted.</span>';
                        infoBox.setAttribute('data-loaded', 'true');
                        infoBox.removeAttribute('data-loading');
                    });
            }
        }
    };

    // Start initialization workflow
    initializeData();
    loadWeatherStats();

    // Safety timeout in case load events fail
    setTimeout(function () {
        if (!baseDone) {
            baseDone = true;
            checkReady();
        }
    }, 4000);
})();
