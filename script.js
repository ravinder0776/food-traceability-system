// Database integration: No localStorage initialization needed, data is handled by server API
const API_BASE_URL = `http://${window.location.hostname || 'localhost'}:3000`;


// Helper function to format expiry date
function formatExpiryDate(date) {
    if (!date || date === null || date === undefined) {
        return 'Not specified';
    }
    const d = new Date(date);
    if (isNaN(d.getTime())) {
        return 'Not specified';
    }
    return d.toLocaleDateString();
}

// Helper function to show a message and clear it after a timeout
function showTemporaryMessage(elementId, text, duration = 5000) {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = text;
        setTimeout(() => {
            if (element.textContent === text) { // Only clear if it hasn't been changed by something else
                element.textContent = '';
            }
        }, duration);
    }
}

// Redirect to localhost if accessed via file:// to enable session cookies
if (window.location.protocol === 'file:') {
    alert('This application requires a server to run. Redirecting you to the local server.');
    // Extracts the filename, e.g., "producer.html" from a file path
    const pathParts = window.location.pathname.split('/');
    const filename = pathParts[pathParts.length - 1] || 'index.html';
    window.location.href = `http://localhost:3000/${filename}`;
}

// Registration
document.getElementById('registerForm')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    // Clear previous messages
    const username = document.getElementById('regUsername').value;
    const password = document.getElementById('regPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const producerType = document.getElementById('producerType').value;
    if (password !== confirmPassword) {
        showTemporaryMessage('message', 'Passwords do not match.');
        return;
    }
    // Validate username to contain only alphabetic characters
    const usernameRegex = /^[a-zA-Z]+$/;
    if (!usernameRegex.test(username)) {
        showTemporaryMessage('message', 'Username must contain only alphabetic characters.');
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/api/register`, {
             method: "POST",
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, type: producerType })
        });
        const data = await response.json();
        if (response.ok) {
            showTemporaryMessage('message', data.message, 2000);
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 2000);
        } else {
            showTemporaryMessage('message', data.error);
        }
    } catch (error) {
        console.error('Registration error:', error);
        showTemporaryMessage('message', 'Registration failed. Please check console for details.');
    }
});

// Producer login on producer.html
document.getElementById('producerLoginForm')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    // Clear previous messages
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();

    // Basic validation
    if (!username || !password) {
        showTemporaryMessage('message', 'Please enter both username and password.');
        return;
    }

    // Validate username to contain only alphabetic characters
    const usernameRegex = /^[a-zA-Z]+$/;
    if (!usernameRegex.test(username)) {
        showTemporaryMessage('message', 'Username must contain only alphabetic characters.');
        return;
    }

    // Check for potentially problematic characters
    const forbiddenChars = /["\\]/;
    if (forbiddenChars.test(username) || forbiddenChars.test(password)) {
        showTemporaryMessage('message', 'Username and password cannot contain quotes or backslashes.');
        return;
    }

    const loginData = { username, password, type: 'producer' };
    console.log('Sending login data:', loginData); // Debug log

    try {
        const response = await fetch(`${API_BASE_URL}/api/login`, {
            method: "POST",
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(loginData),
            credentials: 'include'
        });
        const data = await response.json();
        if (response.ok) {
            document.querySelector('.container').style.display = 'none';
            document.getElementById('dashboard').style.display = 'block';
            setFormRequirements();
            displayPreviousProducts();
        } else {
            showTemporaryMessage('message', data.error);
        }
    } catch (error) {
        console.error('Login error:', error);
        showTemporaryMessage('message', 'Login failed. Please check console for details.');
    }
});

// Vendor login on vendor.html
document.getElementById('vendorLoginForm')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    // Clear previous messages
    const username = document.getElementById('username').value.trim();

    // Basic validation
    if (!username) {
        showTemporaryMessage('message', 'Please enter username.');
        return;
    }

    // Check for potentially problematic characters
    const forbiddenChars = /["\\]/;
    if (forbiddenChars.test(username)) {
        showTemporaryMessage('message', 'Username cannot contain quotes or backslashes.');
        return;
    }

    const loginData = { username, type: 'vendor' };
    console.log('Sending vendor login data:', loginData); // Debug log

    try {
        const response = await fetch(`${API_BASE_URL}/api/login`, {
            method: "POST",
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(loginData),
            credentials: 'include'
        });
        const data = await response.json();
        if (response.ok) {
            document.querySelector('.container').style.display = 'none';
            document.getElementById('dashboard').style.display = 'block';
            displayTransferredProducts();
        } else {
            showTemporaryMessage('message', data.error);
        }
    } catch (error) {
        console.error('Vendor login error:', error);
        showTemporaryMessage('message', 'Login failed. Please check console for details.');
    }
});

// Check if producer is already logged in on producer.html
if (window.location.pathname.endsWith('producer.html')) {
    // Check if user is logged in
    fetch(`${API_BASE_URL}/api/me`, {
        credentials: 'include'
    })
    .then(response => response.json())
    .then(data => {
        if (data.user && ['farmer', 'manufacturer'].includes(data.user.type)) {
            document.querySelector('.container').style.display = 'none';
            document.getElementById('dashboard').style.display = 'block';
            setFormRequirements();
            displayPreviousProducts();
        } else {
            document.querySelector('.container').style.display = 'block';
            document.getElementById('dashboard').style.display = 'none';
        }
    })
    .catch(error => {
        console.error('Session check error:', error);
        document.querySelector('.container').style.display = 'block';
        document.getElementById('dashboard').style.display = 'none';
    });
}

// Check if vendor is already logged in on vendor.html
if (window.location.pathname.endsWith('vendor.html')) {
    // Check if user is logged in
    fetch(`${API_BASE_URL}/api/me`, {
        credentials: 'include'
    })
    .then(response => response.json())
    .then(data => {
        if (data.user && data.user.type === 'vendor') {
            document.querySelector('.container').style.display = 'none';
            document.getElementById('dashboard').style.display = 'block';
            displayTransferredProducts();
        } else {
            document.querySelector('.container').style.display = 'block';
            document.getElementById('dashboard').style.display = 'none';
        }
    })
    .catch(error => {
        console.error('Session check error:', error);
        document.querySelector('.container').style.display = 'block';
        document.getElementById('dashboard').style.display = 'none';
    });
}

// Home page buttons
document.getElementById('producerBtn')?.addEventListener('click', function() {
    localStorage.removeItem('loggedInUser');
    window.location.href = 'producer.html';
});

document.getElementById('vendorBtn')?.addEventListener('click', function() {
    window.location.href = 'vendor.html';
});

document.getElementById('customerBtn')?.addEventListener('click', function() {
    window.location.href = 'customer.html';
});

// Global object to hold location tracking intervals
let activeTrackers = {};
// Global flag for edit mode
let isEditing = false;
let editingProductId = null;

// Function to set form field requirements based on producer type
async function setFormRequirements() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/me`, { credentials: 'include' });
        const data = await response.json();
        if (data.user && ['farmer', 'manufacturer'].includes(data.user.type)) {
            const type = data.user.type;
            document.getElementById('freshnessDays').required = (type === 'farmer');
            document.getElementById('expiryDate').required = (type === 'manufacturer');
            document.getElementById('certificate').required = (type === 'manufacturer');

            const freshnessDaysEl = document.getElementById('freshnessDays');
            const expiryDateEl = document.getElementById('expiryDate');
            const certificateEl = document.getElementById('certificate');

            // Find associated labels. This is safer than using parentElement.
            const freshnessLabel = document.querySelector('label[for="freshnessDays"]');
            const expiryLabel = document.querySelector('label[for="expiryDate"]');
            const certificateLabel = document.querySelector('label[for="certificate"]');

            if (type === 'farmer') {
                if (freshnessDaysEl) {
                    freshnessDaysEl.required = true;
                    freshnessDaysEl.style.display = '';
                }
                if (freshnessLabel) freshnessLabel.style.display = '';

                if (expiryDateEl) {
                    expiryDateEl.required = false;
                    expiryDateEl.style.display = 'none';
                }
                if (expiryLabel) expiryLabel.style.display = 'none';

                if (certificateEl) {
                    certificateEl.required = false;
                    certificateEl.style.display = 'none';
                }
                if (certificateLabel) certificateLabel.style.display = 'none';
            } else if (type === 'manufacturer') {
                if (freshnessDaysEl) {
                    freshnessDaysEl.required = false;
                    freshnessDaysEl.style.display = 'none';
                }
                if (freshnessLabel) freshnessLabel.style.display = 'none';

                if (expiryDateEl) {
                    expiryDateEl.required = true;
                    expiryDateEl.style.display = '';
                }
                if (expiryLabel) expiryLabel.style.display = '';

                if (certificateEl) {
                    certificateEl.required = true;
                    certificateEl.style.display = '';
                }
                if (certificateLabel) certificateLabel.style.display = '';
            }
        }
    } catch (error) {
        console.error('Error fetching user type for form requirements:', error);
    }
}

// Product form submission
document.getElementById('productForm')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    if (isEditing) {
        await updateProduct(editingProductId);
    } else {
        await addProduct();
    }
});

// Function to download QR code
function downloadQR(url, productId) {
    const link = document.createElement('a');
    link.href = url;
    link.download = `QR_Code_${productId}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Add product function
async function addProduct() {
    const submitBtn = document.querySelector('#productForm button[type="submit"]');
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Verifying & Adding...';
    }

    const formData = new FormData();
    formData.append('name', document.getElementById('productName').value);
    formData.append('producerName', document.getElementById('producerName').value);
    formData.append('productionDate', document.getElementById('productionDate').value);
    formData.append('expiryDate', document.getElementById('expiryDate').value);
    formData.append('freshnessDays', document.getElementById('freshnessDays').value);
    formData.append('village', document.getElementById('village').value);
    formData.append('mandal', document.getElementById('mandal').value);
    formData.append('district', document.getElementById('district').value);
    formData.append('state', document.getElementById('state').value);
    const imageFile = document.getElementById('image').files[0];
    if (imageFile) {
        formData.append('image', imageFile);
    }
    const certificateFile = document.getElementById('certificate').files[0];
    if (certificateFile) {
        formData.append('certificate', certificateFile);
    }

    try {
        const response = await fetch(`${API_BASE_URL}/api/products`, {
            method: "POST",
            body: formData,
            credentials: 'include'
        });
        const data = await response.json();
        if (response.ok) {
            // Display QR code
            document.getElementById('qrCode').innerHTML = `
                <p>QR Code for Product ID: ${data.productId}</p>
                <img src="${data.qrUrl}" alt="QR Code" style="width:200px; height:200px;">
                <br>
                <button onclick="downloadQR('${data.qrUrl}', '${data.productId}')" style="margin-top: 10px; background-color: #28a745; color: white; padding: 8px 15px; border: none; border-radius: 4px; cursor: pointer;">Download QR Code</button>
            `;
            showTemporaryMessage('dashboardMessage', 'Product added successfully!');
            document.getElementById('formMessage').textContent = '';
            // Refresh the product list
            displayPreviousProducts();
            // Clear form fields
            document.getElementById('productForm').reset();
            document.getElementById('productionDate').value = new Date().toISOString().split('T')[0];
        } else {
            showTemporaryMessage('formMessage', data.error || 'An unknown error occurred.');
            document.getElementById('dashboardMessage').textContent = '';
        }
    } catch (error) {
        console.error('Product add error:', error);
        showTemporaryMessage('dashboardMessage', 'Failed to add product. Please check console for details.');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Add Product';
        }
    }
}

// Function to display previous products for the logged-in producer
async function displayPreviousProducts() {
    // Since session is server-side, assume user is logged in if dashboard is visible
    // In a real app, you might check session via API
    const productsList = document.getElementById('productsList');
    if (!productsList) return;
    productsList.innerHTML = '<h2>Your Previous Products</h2>';
    try {
        const response = await fetch(`${API_BASE_URL}/api/products`, {
            credentials: 'include'
        });
        const products = await response.json();
        if (response.ok) {
            if (products.length === 0) {
                productsList.innerHTML += '<p>No products added yet.</p>';
            } else {
                const now = new Date();
                products.forEach(product => {
                    const createdAt = new Date(product.created_at);
                    const timeDiff = now - createdAt;
                    const fiveMinutes = 5 * 60 * 1000;
                    const showEditButton = timeDiff < fiveMinutes;
                    const productId = product._id || product.id;
                    const imageHtml = product.image && product.image !== 'No image' ? `<p><strong>Image:</strong></p><img src="/static/image/${product.image}" alt="${product.name}" style="max-width: 200px; max-height: 200px;">` : `<p><strong>Image:</strong> No image uploaded</p>`;
                    const certificateHtml = product.certificate && product.certificate !== 'No certificate' ? `<p><strong>Certificate:</strong></p><img src="/static/image/${product.certificate}" alt="Certificate" style="max-width: 200px; max-height: 200px;">` : '';
                    const expiryHtml = product.expiry_date ? `<p><strong>Expiry Date:</strong> ${formatExpiryDate(product.expiry_date)}</p>` : '';
                    const freshnessHtml = product.freshness_days ? `<p><strong>Freshness Days:</strong> ${product.freshness_days}</p>` : '';
                    const qrCodeHtml = `<p><strong>QR Code:</strong></p><img src="${product.qrUrl}" alt="QR Code" style="width:200px; height:200px;">`;
                    
                    // Check transfer eligibility
                    const history = product.blockchainHistory || [];
                    const transfers = history.filter(h => h.type === 'transfer');
                    const isTransferred = transfers.length > 0;
                    const canTransfer = !isTransferred || product.deletedByVendor;
                    const transferBtn = canTransfer 
                        ? `<button onclick="transferProduct('${productId}')" style="margin-top: 10px; background-color: blue; color: white;">Transfer Product</button>`
                        : `<button disabled style="margin-top: 10px; background-color: #6c757d; color: white; cursor: not-allowed;" title="Product already transferred">Transferred</button>`;

                    let deliveredBtn = '';
                    if (product.delivered) {
                        deliveredBtn = `<button disabled style="margin-top: 10px; background-color: green; color: white; cursor: default;">Delivered</button>`;
                    } else if (!canTransfer) {
                        deliveredBtn = `<button disabled style="margin-top: 10px; background-color: #6c757d; color: white; cursor: not-allowed;" title="Product is with a vendor.">Mark Delivered</button>`;
                    } else {
                        deliveredBtn = `<button onclick="markProductAsDelivered('${productId}')" style="margin-top: 10px; background-color: #28a745; color: white;">Mark Delivered</button>`;
                    }

                    productsList.innerHTML += `
                        <div class="product-item">
                            <h3>${product.name}</h3>
                            <p><strong>Producer Name:</strong> ${product.producer_name || 'N/A'}</p>
                            <p><strong>Production Date:</strong> ${new Date(product.production_date).toLocaleDateString()}</p>
                            ${expiryHtml}
                            ${freshnessHtml}
                            <p><strong>Location:</strong> ${product.village}, ${product.mandal}, ${product.district}, ${product.state}</p>
                            ${imageHtml}
                            ${certificateHtml}
                            <p><strong>Product ID:</strong> <span style="font-size: 18px; font-weight: bold;">${productId}</span></p>
                            ${qrCodeHtml}
                            ${showEditButton ? `<button id="edit-btn-${productId}" onclick="editProduct('${productId}')" style="margin-top: 10px;">Edit Product</button>` : ''}
                            ${transferBtn}
                            ${deliveredBtn}
                            <button onclick="deleteProduct('${productId}')" style="margin-top: 10px; background-color: red; color: white;">Delete Product</button>
                        </div>
                    `;
                });
            }
        } else {
            productsList.innerHTML += '<p>Failed to load products.</p>';
        }
    } catch (error) {
        console.error('Load products error:', error);
        productsList.innerHTML += '<p>Failed to load products. Please check console for details.</p>';
    }
}

// Logout functionality
document.getElementById('logoutBtn')?.addEventListener('click', async function() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/logout`, {
            method: "POST",
            credentials: 'include'
        });
        const data = await response.json();
        if (response.ok) {
            // Reload the page to clear all state and show the login form.
            window.location.reload();
        } else {
            showTemporaryMessage('dashboardMessage', data.error);
        }
    } catch (error) {
        console.error('Logout error:', error);
        showTemporaryMessage('dashboardMessage', 'Logout failed. Please check console for details.');
    }
});

// Load previous products on producer page load
// Note: displayPreviousProducts() is already called in the session check above

// Function to display transferred products for the logged-in vendor
async function displayTransferredProducts() {
    const productsList = document.getElementById('productsList');
    if (!productsList) return;
    productsList.innerHTML = '<h2>Transferred Products</h2>';
    try {
        const response = await fetch(`${API_BASE_URL}/api/vendor/products`, {
            credentials: 'include'
        });
        const products = await response.json();
        if (response.ok) {
            if (products.length === 0) {
                productsList.innerHTML += '<p>No products transferred to you yet.</p>';
            } else {
                const storedTrackingIds = JSON.parse(localStorage.getItem('activeTrackingIds') || '[]');

                products.forEach(product => {
                    const productId = product._id || product.id;
                    const isTracking = storedTrackingIds.includes(productId);
                    const trackingDisplay = isTracking ? 'inline' : 'none';
                    const imageHtml = product.image && product.image !== 'No image' ? `<p><strong>Image:</strong></p><img src="/static/image/${product.image}" alt="${product.name}" style="max-width: 200px; max-height: 200px;">` : `<p><strong>Image:</strong> No image uploaded</p>`;
                    const certificateHtml = product.certificate && product.certificate !== 'No certificate' ? `<p><strong>Certificate:</strong></p><img src="/static/image/${product.certificate}" alt="Certificate" style="max-width: 200px; max-height: 200px;">` : '';
                    const expiryHtml = product.expiry_date ? `<p><strong>Expiry Date:</strong> ${formatExpiryDate(product.expiry_date)}</p>` : '';
                    const freshnessHtml = product.freshness_days ? `<p><strong>Freshness Days:</strong> ${product.freshness_days}</p>` : '';
                    const qrCodeHtml = `<p><strong>QR Code:</strong></p><img src="${product.qrUrl}" alt="QR Code" style="width:200px; height:200px;">`;
                    productsList.innerHTML += `
                        <div class="product-item">
                            <input type="checkbox" class="product-checkbox" data-product-id="${productId}" ${product.delivered ? 'disabled' : ''} style="float: right; width: 20px; height: 20px;">
                            <h3>${product.name} <span id="tracking-indicator-${productId}" style="display: ${trackingDisplay}; color: #dc3545; font-size: 0.8em; margin-left: 10px;">● LIVE</span></h3>
                            <h3>${product.name}</h3>
                            <p><strong>Producer Name:</strong> ${product.producer_name || 'N/A'}</p>
                            <p><strong>Production Date:</strong> ${new Date(product.production_date).toLocaleDateString()}</p>
                            ${expiryHtml}
                            ${freshnessHtml}
                            <p><strong>Location:</strong> ${product.village}, ${product.mandal}, ${product.district}, ${product.state}</p>
                            ${imageHtml}
                            ${certificateHtml}
                            <p><strong>Product ID:</strong> <span style="font-size: 18px; font-weight: bold;">${productId}</span></p>
                            ${qrCodeHtml}
                            ${product.delivered
                                ? '<p style="color: green; font-weight: bold; margin-top: 10px;">Product Delivered</p>'
                                : `<div style="margin-top: 10px; display: flex; justify-content: flex-end;">
                                       <button onclick="deleteProduct('${productId}')" style="background-color: red; color: white;">Delete Product</button>
                                   </div>`
                            }
                        </div>
                    `;
                });

                // Add buttons for bulk actions at the bottom-left
                productsList.innerHTML += `
                    <div style="margin-top: 20px; padding-top: 10px; border-top: 1px solid #ccc; display: flex; justify-content: flex-start; align-items: center; gap: 10px;">
                        <button id="selectAllBtn" style="background-color: #6c757d; color: white; padding: 10px 15px; border: none; border-radius: 4px; cursor: pointer;">Select All</button>
                        <button id="startTrackingBtn" style="background-color: #17a2b8; color: white; padding: 10px 15px; border: none; border-radius: 4px; cursor: pointer;">Start Delivery Tracking</button>
                        <button id="stopTrackingBtn" style="background-color: #ffc107; color: black; padding: 10px 15px; border: none; border-radius: 4px; cursor: pointer;">Stop Delivery Tracking</button>
                        <button id="markSelectedAsDeliveredBtn" style="background-color: #28a745; color: white; padding: 10px 15px; border: none; border-radius: 4px; cursor: pointer;">Mark Selected as Delivered</button>
                    </div>
                `;

                document.getElementById('startTrackingBtn').addEventListener('click', () => {
                    const selectedIds = Array.from(document.querySelectorAll('.product-checkbox:checked')).map(cb => cb.dataset.productId);
                    if (selectedIds.length === 0) {
                        alert('Please select at least one product to start tracking.');
                        return;
                    }
                    startLocationTracking(selectedIds);
                });

                document.getElementById('stopTrackingBtn').addEventListener('click', () => {
                    const selectedIds = Array.from(document.querySelectorAll('.product-checkbox:checked')).map(cb => cb.dataset.productId);
                    if (selectedIds.length === 0) {
                        // If no products are selected, require selection for clarity.
                        alert('Please select products to stop tracking.');
                        return;
                    }
                    stopLocationTracking(selectedIds);
                    alert(`Live location tracking stopped for the selected product(s).`);
                });

                document.getElementById('markSelectedAsDeliveredBtn').addEventListener('click', () => {
                    const selectedIds = Array.from(document.querySelectorAll('.product-checkbox:checked')).map(cb => cb.dataset.productId);
                    if (selectedIds.length === 0) {
                        alert('Please select at least one product to mark as delivered.');
                        return;
                    }
                    markSelectedAsDelivered(selectedIds);
                });

                const selectAllBtn = document.getElementById('selectAllBtn');
                const productCheckboxes = document.querySelectorAll('.product-checkbox:not(:disabled)');

                selectAllBtn.addEventListener('click', function() {
                    // If not all are selected, select all. Otherwise, deselect all.
                    const allCurrentlySelected = Array.from(productCheckboxes).every(cb => cb.checked);
                    productCheckboxes.forEach(checkbox => {
                        checkbox.checked = !allCurrentlySelected;
                    });
                    updateSelectAllButtonState();
                });

                function updateSelectAllButtonState() {
                    if (productCheckboxes.length === 0) {
                        selectAllBtn.disabled = true;
                        selectAllBtn.textContent = 'Select All';
                        return;
                    }
                    selectAllBtn.disabled = false;
                    const allChecked = Array.from(productCheckboxes).every(cb => cb.checked);
                    if (allChecked) {
                        selectAllBtn.textContent = 'Deselect All';
                    } else {
                        selectAllBtn.textContent = 'Select All';
                    }
                }

                productCheckboxes.forEach(checkbox => checkbox.addEventListener('change', updateSelectAllButtonState));
                updateSelectAllButtonState();

                // Restore tracking for products that were being tracked before reload/logout
                const storedIds = JSON.parse(localStorage.getItem('activeTrackingIds') || '[]');
                if (storedIds.length > 0) {
                    // Only track products that are in the current list and not delivered
                    const validIds = storedIds.filter(id => 
                        products.some(p => {
                            const pId = p._id || p.id;
                            return pId === id && !p.delivered;
                        })
                    );
                    
                    // Sync localStorage if needed (remove delivered/invalid ids)
                    if (validIds.length !== storedIds.length) {
                        localStorage.setItem('activeTrackingIds', JSON.stringify(validIds));
                    }

                    // Start tracking if not already started
                    const idsToStart = validIds.filter(id => !activeTrackers[id]);
                    if (idsToStart.length > 0) {
                        console.log('Restoring persistent tracking for:', idsToStart);
                        startLocationTracking(idsToStart, true);
                    }
                }
            }
        } else {
            productsList.innerHTML += '<p>Failed to load products.</p>';
        }
    } catch (error) {
        console.error('Load transferred products error:', error);
        productsList.innerHTML += '<p>Failed to load products. Please check console for details.</p>';
    }
}

// Helper for reverse geocoding
async function reverseGeocode(lat, lng) {
    try {
        const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`);
        const data = await response.json();
        if (data) {
            const village = data.locality || data.city || '';
            const state = data.principalSubdivision || '';
            let district = '';

            if (data.localityInfo && data.localityInfo.administrative) {
                const admins = data.localityInfo.administrative.sort((a, b) => a.order - b.order);
                const subAdmins = admins.filter(a => 
                    a.name !== data.countryName && 
                    a.name !== data.principalSubdivision
                );
                if (subAdmins.length > 0) district = subAdmins[0].name;
            }
            const parts = [village, district, state].filter(p => p);
            if (parts.length > 0) return parts.join(', ');
        }
        return `Lat: ${lat.toFixed(4)}, Lng: ${lng.toFixed(4)}`;
    } catch (error) {
        console.error('Reverse geocode error:', error);
        return `Lat: ${lat.toFixed(4)}, Lng: ${lng.toFixed(4)}`;
    }
}

// New function to start GPS tracking
function startLocationTracking(productIds, silent = false) {
    if (!navigator.geolocation) {
        alert('Geolocation is not supported by your browser.');
        return;
    }

    // Clear any existing trackers for these products to avoid duplicates
    // This also handles removing from localStorage, so we re-add them after
    stopLocationTracking(productIds);

    // Save to localStorage for persistence across reloads/logouts
    const storedIds = new Set(JSON.parse(localStorage.getItem('activeTrackingIds') || '[]'));
    productIds.forEach(id => storedIds.add(id));
    localStorage.setItem('activeTrackingIds', JSON.stringify([...storedIds]));

    // Update UI
    productIds.forEach(id => {
        const indicator = document.getElementById(`tracking-indicator-${id}`);
        if (indicator) indicator.style.display = 'inline';
    });

    let lastRunTime = 0;
    const UPDATE_INTERVAL = 10 * 60 * 1000; // 10 minutes
    let lastKnownPosition = null;

    const sendUpdate = async (lat, lng) => {
        const now = Date.now();
        // Prevent duplicate sends if called close together
        if (lastRunTime !== 0 && now - lastRunTime < UPDATE_INTERVAL) return;
        
        lastRunTime = now;
        console.log(`Sending location update: ${lat}, ${lng}`);

        // Reverse geocode to get a human-readable location
        const locationString = await reverseGeocode(lat, lng);

        // Call backend to log this location
        try {
            const response = await fetch(`${API_BASE_URL}/api/products/track-location`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ productIds, location: locationString }),
                credentials: 'include'
            });
            if (response.ok) {
                console.log(`Location updated for products: ${productIds.join(', ')}`);
                showTemporaryMessage('dashboardMessage', `Location updated: ${locationString}`, 3000);
            } else {
                const data = await response.json();
                console.error('Failed to update location:', data.error);
                showTemporaryMessage('dashboardMessage', `Error: ${data.error}`, 5000);
            }
        } catch (error) {
            console.error('Error sending location update:', error);
            showTemporaryMessage('dashboardMessage', 'Error sending location update to server.', 5000);
        }
    };

    // Use watchPosition for better background execution support
    const watchId = navigator.geolocation.watchPosition((position) => {
        lastKnownPosition = position;
        const { latitude, longitude } = position.coords;
        console.log(`Location acquired via watch: ${latitude}, ${longitude}`);
        
        // Only send update if interval has passed since the last update
        // or if this is the first update (lastRunTime is 0)
        if (Date.now() - lastRunTime >= UPDATE_INTERVAL) {
            sendUpdate(latitude, longitude);
        }
    }, (error) => {
        console.error('Geolocation error:', error.message);
        if (!silent && error.code === 1) {
             alert(`Geolocation permission denied.`);
             stopLocationTracking(productIds);
        }
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });

    // Fallback interval to ensure updates even if stationary
    const intervalId = setInterval(() => {
        if (Date.now() - lastRunTime >= UPDATE_INTERVAL) {
            console.log('Interval triggered update check');
            if (lastKnownPosition) {
                const { latitude, longitude } = lastKnownPosition.coords;
                sendUpdate(latitude, longitude);
            } else {
                // Try to force a get if we have no position yet
                navigator.geolocation.getCurrentPosition((position) => {
                    lastKnownPosition = position;
                    const { latitude, longitude } = position.coords;
                    sendUpdate(latitude, longitude);
                }, (err) => console.error('Interval position fetch failed', err), 
                { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
            }
        }
    }, 60 * 1000); // Check every minute

    // Store the tracker object
    const trackerObj = { watchId, intervalId };
    productIds.forEach(id => {
        activeTrackers[id] = trackerObj;
    });

    if (!silent) {
        alert(`Live location tracking started for ${productIds.length} product(s). It will update every 10 minutes until you stop it or mark the products as delivered.`);
    }
}

// New function to stop GPS tracking
function stopLocationTracking(productIds) {
    const trackersToClear = new Set();
    productIds.forEach(id => {
        if (activeTrackers[id]) {
            trackersToClear.add(activeTrackers[id]);
            // Remove all products that share this tracker object from the activeTrackers
            for (const pid in activeTrackers) {
                if (activeTrackers[pid] === activeTrackers[id]) {
                    delete activeTrackers[pid];
                }
            }
        }
    });

    if (trackersToClear.size > 0) {
        trackersToClear.forEach(tracker => {
            if (tracker.watchId !== undefined) navigator.geolocation.clearWatch(tracker.watchId);
            if (tracker.intervalId !== undefined) clearInterval(tracker.intervalId);
        });
        console.log(`Stopped location tracking for ${trackersToClear.size} tracker(s).`);
    }

    // Update UI
    productIds.forEach(id => {
        const indicator = document.getElementById(`tracking-indicator-${id}`);
        if (indicator) indicator.style.display = 'none';
    });

    // Remove from localStorage so it doesn't auto-resume
    let storedIds = JSON.parse(localStorage.getItem('activeTrackingIds') || '[]');
    storedIds = storedIds.filter(id => !productIds.includes(id));
    localStorage.setItem('activeTrackingIds', JSON.stringify(storedIds));
}

// Mark product as delivered
function markSelectedAsDelivered(productIds) {
    showConfirmationModal(`Are you sure you want to mark ${productIds.length} product(s) as delivered?`, async () => {
        // Stop tracking for these products when they are delivered
        stopLocationTracking(productIds);

        try {
            const response = await fetch(`${API_BASE_URL}/api/products/deliver`, {
                method: "POST",
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ productIds }),
                credentials: 'include'
            });
            const data = await response.json();
            if (response.ok) {
                alert(data.message);
                displayTransferredProducts(); // Refresh list
            } else {
                if (response.status === 401) {
                    alert('Session expired or unauthorized. Please log in again.');
                    window.location.reload();
                } else {
                    alert('Error: ' + (data.error || 'Unknown error'));
                }
            }
        } catch (error) {
            console.error('Mark as delivered error:', error);
            alert('Failed to mark products as delivered.');
        }
    });
}

// Home page logic
if (window.location.pathname.endsWith('index.html')) {
    // No login required, just show buttons
}

// Edit product function
async function editProduct(productId) {
    try {
        const response = await fetch(`${API_BASE_URL}/api/products/${productId}`, {
            credentials: 'include'
        });
        const productData = await response.json();
        if (response.ok) {
            // Populate the form with existing data
            document.getElementById('productName').value = productData.name;
            document.getElementById('producerName').value = productData.producer_name || '';
            document.getElementById('productionDate').value = productData.production_date;
            document.getElementById('expiryDate').value = productData.expiry_date;
            document.getElementById('freshnessDays').value = productData.freshness_days;
            document.getElementById('village').value = productData.village;
            document.getElementById('mandal').value = productData.mandal;
            document.getElementById('district').value = productData.district;
            document.getElementById('state').value = productData.state;
            // Note: Image file input can't be pre-populated for security reasons

            // Set edit mode
            isEditing = true;
            editingProductId = productId;

            // Change form submit button to update
            const submitBtn = document.querySelector('#productForm button[type="submit"]');
            submitBtn.textContent = 'Update Product';

            // Hide the edit button after 1 minutes
            const editBtn = document.getElementById(`edit-btn-${productId}`);
            if (editBtn) {
                setTimeout(() => {
                    editBtn.style.display = 'none';
                    if (isEditing && editingProductId === productId) {
                        // Reset form if still in edit mode for this product
                        document.getElementById('productForm').reset();
                        submitBtn.textContent = 'Add Product';
                        isEditing = false;
                        editingProductId = null;
                        document.getElementById('dashboardMessage').textContent = 'Edit session expired. Please try again.';
                    }
                }, 60* 1000); // 1 minutes
            }
        } else {
            alert('Failed to load product data');
        }
    } catch (error) {
        console.error('Edit product error:', error);
        alert('Failed to load product data');
    }
}

// Update product function
async function updateProduct(productId) {
    const formData = new FormData();
    formData.append('name', document.getElementById('productName').value);
    formData.append('producerName', document.getElementById('producerName').value);
    formData.append('productionDate', document.getElementById('productionDate').value);
    formData.append('expiryDate', document.getElementById('expiryDate').value);
    formData.append('freshnessDays', document.getElementById('freshnessDays').value);
    formData.append('village', document.getElementById('village').value);
    formData.append('mandal', document.getElementById('mandal').value);
    formData.append('district', document.getElementById('district').value);
    formData.append('state', document.getElementById('state').value);
    const imageFile = document.getElementById('image').files[0];
    if (imageFile) {
        formData.append('image', imageFile);
    }
    const certificateFile = document.getElementById('certificate').files[0];
    if (certificateFile) {
        formData.append('certificate', certificateFile);
    }
    try {
        const response = await fetch(`${API_BASE_URL}/api/products/${productId}`, {
            method: "PUT",
            body: formData,
            credentials: 'include'
        });
        if (response.ok) {
            const data = await response.json();
            showTemporaryMessage('dashboardMessage', 'Product updated successfully!');
            // Reset form and edit mode
            document.getElementById('productForm').reset();
            const submitBtn = document.querySelector('#productForm button[type="submit"]');
            submitBtn.textContent = 'Add Product';
            isEditing = false;
            editingProductId = null;
            // Refresh the product list
            displayPreviousProducts();
        } else {
            const errorText = await response.text();
            console.error('Update product error response:', errorText);
            showTemporaryMessage('formMessage', 'Failed to update product. Please check console for details.');
            document.getElementById('dashboardMessage').textContent = '';
        }
    } catch (error) {
        console.error('Update product error:', error);
        showTemporaryMessage('dashboardMessage', 'Failed to update product. Please check console for details.');
    }
}

// Transfer product function
async function transferProduct(productId) {
    document.getElementById('transferProductId').value = productId;
    document.getElementById('transferForm').style.display = 'block';
}

// Submit transfer
document.getElementById('submitTransferBtn')?.addEventListener('click', async function() {
    const productId = document.getElementById('transferProductId').value;
    const toUser = document.getElementById('transferToUser').value.trim();
    const location = document.getElementById('transferLocation').value.trim();
    if (!toUser || !location) {
        alert('Please fill in all fields.');
        return;
    }
    try {
        const response = await fetch(`${API_BASE_URL}/api/transfer/${productId}`, {
            method: "POST",
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ toUser, location }),
            credentials: 'include'
        });
        const data = await response.json();
        if (response.ok) {
            showTemporaryMessage('dashboardMessage', data.message);
            document.getElementById('transferForm').style.display = 'none';
            document.getElementById('transferToUser').value = '';
            document.getElementById('transferLocation').value = '';
            displayPreviousProducts(); // Refresh list
        } else {
            showTemporaryMessage('dashboardMessage', data.error);
        }
    } catch (error) {
        console.error('Transfer product error:', error);
        showTemporaryMessage('dashboardMessage', 'Failed to transfer product. Please check console for details.');
    }
});

// Cancel transfer
document.getElementById('cancelTransferBtn')?.addEventListener('click', function() {
    document.getElementById('transferForm').style.display = 'none';
    document.getElementById('transferToUser').value = '';
    document.getElementById('transferLocation').value = '';
});

// Mark product as delivered (Producer)
function markProductAsDelivered(productId) {
    showConfirmationModal('Are you sure you want to mark this product as delivered?', async () => {
        // Stop tracking if active
        stopLocationTracking([productId]);

        try {
            const response = await fetch(`${API_BASE_URL}/api/products/deliver`, {
                method: "POST",
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ productIds: [productId] }),
                credentials: 'include'
            });
            const data = await response.json();
            if (response.ok) {
                alert(data.message);
                displayPreviousProducts(); // Refresh producer list
            } else {
                alert('Error: ' + (data.error || 'Unknown error'));
            }
        } catch (error) {
            console.error('Mark as delivered error:', error);
            alert('Failed to mark product as delivered.');
        }
    });
}


// Delete product function
async function deleteProduct(productId) {
    if (!confirm('Are you sure you want to delete this product?')) {
        return;
    }
    try {
        const response = await fetch(`${API_BASE_URL}/api/products/${productId}`, {
            method: "DELETE",
            credentials: 'include'
        });
        if (response.ok) {
            showTemporaryMessage('dashboardMessage', 'Product deleted successfully!');
            // Refresh the product list
            if (window.location.pathname.endsWith('vendor.html')) {
                displayTransferredProducts();
            } else {
                displayPreviousProducts();
            }
        } else {
            const errorText = await response.text();
            console.error('Delete product error response:', errorText);
            try {
                const errorJson = JSON.parse(errorText);
                alert('Failed to delete: ' + (errorJson.error || errorText));
            } catch (e) {
                alert('Failed to delete: ' + errorText);
            }
            showTemporaryMessage('dashboardMessage', 'Failed to delete product.');
        }
    } catch (error) {
        console.error('Delete product error:', error);
        showTemporaryMessage('dashboardMessage', 'Failed to delete product. Please check console for details.');
    }
}

// Function to show vendor locations
async function showVendorLocations(productId) {
    try {
        const response = await fetch(`${API_BASE_URL}/api/products/${productId}`);
        const productData = await response.json();

        if (response.ok && productData.blockchainHistory) {
            // Filter for transfer and location_update events
            const vendorHistory = productData.blockchainHistory.filter(item =>
                item.type === 'transfer' || item.type === 'location_update' || item.type === 'delivery'
            );

            if (vendorHistory.length === 0) {
                showCustomModal('<h3>No History</h3><p>No vendor location history found for this product.</p>');
                return;
            }

            // Sort chronologically
            vendorHistory.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

            let htmlContent = '<h3 style="margin-top:0;">Vendor Locations Path</h3><div style="text-align: left;">';
            let currentVendor = 'N/A';

            vendorHistory.forEach((item, index) => {
                const date = new Date(item.timestamp).toLocaleString();
                let location, action, icon, color;

                if (item.type === 'transfer') {
                    action = 'Product Transferred';
                    location = item.details.location || 'Unknown Location';
                    currentVendor = item.details.toUser || 'Unknown Vendor';
                    icon = '➡️';
                    color = '#007bff'; // Blue
                    htmlContent += `
                        <div style="margin-bottom: 15px; padding: 10px; border-left: 4px solid ${color}; background-color: #f8f9fa; border-radius: 4px;">
                            <p style="margin: 0; font-weight: bold; color: #333;">${icon} ${action} to ${currentVendor}</p>
                            <p style="margin: 5px 0 0 0; color: #555;">📍 At: ${location}</p>
                            <p style="margin: 5px 0 0 0; font-size: 0.85em; color: #777;">🕒 On: ${date}</p>
                        </div>`;
                } else if (item.type === 'location_update') {
                    action = 'Live Location Update';
                    location = item.details.location || 'Unknown Location';
                    currentVendor = item.details.updatedBy || currentVendor; // The vendor is the one who updated it
                    icon = '🚚';
                    color = '#17a2b8'; // Cyan
                    htmlContent += `
                        <div style="margin-bottom: 15px; padding: 10px; border-left: 4px solid ${color}; background-color: #f8f9fa; border-radius: 4px;">
                            <p style="margin: 0; font-weight: bold; color: #333;">${icon} ${action} by ${currentVendor}</p>
                            <p style="margin: 5px 0 0 0; color: #555;">📍 At: ${location}</p>
                            <p style="margin: 5px 0 0 0; font-size: 0.85em; color: #777;">🕒 On: ${date}</p>
                        </div>`;
                } else if (item.type === 'delivery') {
                    action = 'Product Delivered';
                    currentVendor = item.details.deliveredBy || currentVendor;
                    icon = '✅';
                    color = '#28a745'; // Green
                    htmlContent += `
                        <div style="margin-bottom: 15px; padding: 10px; border-left: 4px solid ${color}; background-color: #f8f9fa; border-radius: 4px;">
                            <p style="margin: 0; font-weight: bold; color: #333;">${icon} ${action} by ${currentVendor}</p>
                            <p style="margin: 5px 0 0 0; font-size: 0.85em; color: #777;">🕒 On: ${date}</p>
                        </div>`;
                }
            });
            htmlContent += '</div>';

            showCustomModal(htmlContent);
        } else {
            showCustomModal('<p>Could not retrieve vendor locations.</p>');
        }
    } catch (error) {
        console.error('Error fetching vendor locations:', error);
        showCustomModal('<p>An error occurred while fetching vendor locations.</p>');
    }
}

// Helper function to create and show a modal
function showCustomModal(content) {
    let modal = document.getElementById('vendorLocationModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'vendorLocationModal';
        modal.style.cssText = `
            position: fixed;
            z-index: 10000;
            left: 0;
            top: 0;
            width: 100%;
            height: 100%;
            overflow: auto;
            background-color: rgba(0,0,0,0.5);
            display: flex;
            justify-content: center;
            align-items: center;
        `;
        
        const modalContent = document.createElement('div');
        modalContent.style.cssText = `
            background-color: #fff;
            padding: 20px;
            border: 1px solid #888;
            width: 90%;
            max-width: 500px;
            border-radius: 8px;
            box-shadow: 0 4px 8px rgba(0,0,0,0.1);
            position: relative;
            max-height: 80vh;
            overflow-y: auto;
        `;

        const closeBtn = document.createElement('span');
        closeBtn.innerHTML = '&times;';
        closeBtn.style.cssText = `
            color: #aaa;
            float: right;
            font-size: 28px;
            font-weight: bold;
            cursor: pointer;
            line-height: 20px;
            position: absolute;
            top: 10px;
            right: 15px;
        `;
        closeBtn.onclick = function() {
            modal.style.display = 'none';
        };
        closeBtn.onmouseover = function() {
            this.style.color = 'black';
        };
        closeBtn.onmouseout = function() {
            this.style.color = '#aaa';
        };

        const bodyDiv = document.createElement('div');
        bodyDiv.id = 'vendorLocationModalBody';
        bodyDiv.style.marginTop = '20px';

        modalContent.appendChild(closeBtn);
        modalContent.appendChild(bodyDiv);
        modal.appendChild(modalContent);
        document.body.appendChild(modal);

        window.onclick = function(event) {
            if (event.target == modal) {
                modal.style.display = 'none';
            }
        };
    }

    document.getElementById('vendorLocationModalBody').innerHTML = content;
    modal.style.display = 'flex';
}

// Scan QR code with camera
document.getElementById('scanBtn')?.addEventListener('click', async function() {
    const video = document.getElementById('scanVideo');
    const canvas = document.getElementById('scanCanvas');
    const ctx = canvas.getContext('2d');

    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        video.srcObject = stream;
        video.style.display = 'block';
        await video.play();

        const scan = () => {
            if (video.readyState === video.HAVE_ENOUGH_DATA) {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const code = jsQR(imageData.data, imageData.width, imageData.height);
                if (code) {
                    // Stop scanning
                    stream.getTracks().forEach(track => track.stop());
                    video.style.display = 'none';

                    try {
                        const qrData = JSON.parse(code.data);
                        const productId = qrData.productId;
                        // Fetch full product data from server
                        fetch(`${API_BASE_URL}/api/products/${productId}`)
                        .then(response => {
                            if (!response.ok) throw new Error('Product not found');
                            return response.json();
                        })
                        .then(productData => {
                            if (productData) {
                                // Display product details
                                let historyHtml = '<h3>Blockchain History for Product ID: ' + productData._id + '</h3><ul>';
                                // Always show the current product as the product entry
                                historyHtml += `<li><strong>Product Entry</strong>: ${productData.name} produced on ${new Date(productData.production_date).toLocaleDateString()} at ${productData.village}, ${productData.mandal}, ${productData.district}, ${productData.state}</li>`;
                                // Display blockchain history (transfers and usages only)
                                if (productData.blockchainHistory && productData.blockchainHistory.length > 0) {
                                    productData.blockchainHistory.forEach(item => {
                                        if (item.type === 'product_entry' || item.type === 'location_update') return; // Skip product entry and location updates
                                        const date = item.timestamp ? new Date(item.timestamp).toLocaleString() : 'Unknown time';
                                        if (item.type === 'transfer') {
                                            const detailsText = `Transferred to ${item.details.toUser} at ${item.details.location}`;
                                            historyHtml += `<li><strong>TRANSFER</strong>: ${date} - ${detailsText}</li>`;
                                        } else if (item.type === 'delivery') {
                                            historyHtml += `<li><strong>DELIVERED</strong>: ${date}</li>`;
                                        } else if (item.type === 'usage') {
                                            const detailsText = `Used: ${item.details.usageDetails}`;
                                            historyHtml += `<li><strong>USAGE</strong>: ${date} - ${detailsText}</li>`;
                                        }
                                    });
                                }
                                historyHtml += '</ul>';
                                const imageHtml = productData.image && productData.image !== 'No image' ? `<p><strong>Image:</strong></p><img src="/static/image/${productData.image}" alt="${productData.name}" style="max-width: 200px; max-height: 200px;">` : `<p><strong>Image:</strong> No image uploaded</p>`;
                                const certificateHtml = productData.certificate && productData.certificate !== 'No certificate' ? `<p><strong>Certificate:</strong></p><img src="/static/image/${productData.certificate}" alt="Certificate" style="max-width: 200px; max-height: 200px;">` : '';
                                const expiryHtml = productData.expiry_date ? `<p><strong>Expiry Date:</strong> ${formatExpiryDate(productData.expiry_date)}</p>` : '';
                                const freshnessHtml = productData.freshness_days ? `<p><strong>Freshness Days:</strong> ${productData.freshness_days}</p>` : '';
                                const hasTransfers = productData.blockchainHistory && productData.blockchainHistory.some(item => item.type === 'transfer');
                                document.getElementById('productDetails').innerHTML = `
                                    <h2>Product Details</h2>
                                    <p><strong>Name:</strong> ${productData.name}</p>
                                    <p><strong>Producer Name:</strong> ${productData.producer_name || 'N/A'}</p>
                                    <p><strong>Production Date:</strong> ${new Date(productData.production_date).toLocaleDateString()}</p>
                                    ${expiryHtml}
                                    ${freshnessHtml}
                                    <p><strong>Location:</strong> ${productData.village}, ${productData.mandal}, ${productData.district}, ${productData.state}</p>
                                    ${imageHtml}
                                    ${certificateHtml}
                                    ${historyHtml}
                                    ${hasTransfers ? `<button onclick="showVendorLocations('${productData._id}')" style="margin-top: 10px; background-color: #17a2b8; color: white; padding: 8px 15px; border: none; border-radius: 4px; cursor: pointer;">Track Vendor Locations</button>` : ''}
                                `;
                                document.getElementById('message').textContent = '';
                            } else {
                                document.getElementById('message').textContent = 'Product not found.';
                            }
                        })
                        .catch(error => {
                            console.error('Fetch product data error:', error);
                            showTemporaryMessage('message', 'Failed to load product data.');
                        });
                    } catch (error) {
                        console.error('Parse QR data error:', error);
                        showTemporaryMessage('message', 'Invalid QR code data.');
                    }
                } else {
                    requestAnimationFrame(scan);
                }
            } else {
                requestAnimationFrame(scan);
            }
        };
        requestAnimationFrame(scan);
    } catch (error) {
        console.error('Camera access error:', error);
        showTemporaryMessage('message', 'Camera access denied or not supported.');
    }
});

// Add Upload QR Image functionality
const scanBtn = document.getElementById('scanBtn');
if (scanBtn) {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.id = 'qrFileInput';
    fileInput.accept = 'image/*';
    fileInput.style.display = 'none';

    const uploadBtn = document.createElement('button');
    uploadBtn.textContent = 'Upload QR Image';
    uploadBtn.id = 'uploadQrBtn';
    uploadBtn.style.marginLeft = '10px';
    uploadBtn.style.backgroundColor = '#4CAF50';
    uploadBtn.style.color = 'white';
    uploadBtn.style.cursor = 'pointer';
    uploadBtn.style.padding = '10px 20px';
    uploadBtn.style.border = 'none';
    uploadBtn.style.borderRadius = '4px';
    uploadBtn.style.fontSize = '16px';

    uploadBtn.addEventListener('mouseover', function() {
        this.style.backgroundColor = '#45a049';
    });
    uploadBtn.addEventListener('mouseout', function() {
        this.style.backgroundColor = '#4CAF50';
    });

    scanBtn.parentNode.insertBefore(uploadBtn, scanBtn.nextSibling);
    scanBtn.parentNode.insertBefore(fileInput, uploadBtn.nextSibling);

    uploadBtn.addEventListener('click', () => fileInput.click());
    
    fileInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (!file) return;

        document.getElementById('message').textContent = 'Decoding...';

        const reader = new FileReader();
        reader.onload = function(event) {
            const img = new Image();
            img.onload = function() {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                canvas.width = img.width;
                canvas.height = img.height;
                ctx.drawImage(img, 0, 0);
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                
                try {
                    const code = jsQR(imageData.data, imageData.width, imageData.height);
                    if (code) {
                        try {
                            const qrData = JSON.parse(code.data);
                            if (qrData.productId) {
                                document.getElementById('manualProductId').value = qrData.productId;
                                fetchProductDetails();
                            } else {
                                showTemporaryMessage('message', 'QR code does not contain a Product ID.');
                            }
                        } catch (error) {
                            console.error('Parse QR data error:', error);
                            showTemporaryMessage('message', 'Invalid QR code data format.');
                        }
                    } else {
                        showTemporaryMessage('message', 'No QR code found in the image.');
                    }
                } catch (e) {
                    console.error('QR Decode error:', e);
                    showTemporaryMessage('message', 'Error decoding QR code.');
                }
            };
            img.onerror = function() {
                 showTemporaryMessage('message', 'Failed to load image.');
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    });
}

// Function to fetch and display product details
async function fetchProductDetails() {
    const productId = document.getElementById('manualProductId').value.trim();
    if (!productId) {
        showTemporaryMessage('message', 'Please enter a Product ID.');
        return;
    }
    document.getElementById('message').textContent = '';
    // Fetch full product data from server
    fetch(`${API_BASE_URL}/api/products/${productId}`)
    .then(response => {
        if (!response.ok) throw new Error('Product not found');
        return response.json();
    })
    .then(productData => {
        if (productData) {
            // Display product details (same as in scan)
            let historyHtml = '<h3>Blockchain History for Product ID: ' + productData._id + '</h3><ul>';
            // Always show the current product as the product entry
            historyHtml += `<li><strong>Product Entry</strong>: ${productData.name} produced on ${new Date(productData.production_date).toLocaleDateString()} at ${productData.village}, ${productData.mandal}, ${productData.district}, ${productData.state}</li>`;
            // Display blockchain history (transfers and usages only)
            if (productData.blockchainHistory && productData.blockchainHistory.length > 0) {
                productData.blockchainHistory.forEach(item => {
                    if (item.type === 'product_entry' || item.type === 'location_update') return; // Skip product entry and location updates
                    const date = item.timestamp ? new Date(item.timestamp).toLocaleString() : 'Unknown time';
                    if (item.type === 'transfer') {
                        const detailsText = `Transferred to ${item.details.toUser} at ${item.details.location}`;
                        historyHtml += `<li><strong>TRANSFER</strong>: ${date} - ${detailsText}</li>`;
                    } else if (item.type === 'delivery') {
                        historyHtml += `<li><strong>DELIVERED</strong>: ${date}</li>`;
                    } else if (item.type === 'usage') {
                        const detailsText = `Used: ${item.details.usageDetails}`;
                        historyHtml += `<li><strong>USAGE</strong>: ${date} - ${detailsText}</li>`;
                    }
                });
            }
            historyHtml += '</ul>';
            const imageHtml = productData.image && productData.image !== 'No image' ? `<p><strong>Image:</strong></p><img src="/static/image/${productData.image}" alt="${productData.name}" style="max-width: 200px; max-height: 200px;">` : `<p><strong>Image:</strong> No image uploaded</p>`;
            const certificateHtml = productData.certificate && productData.certificate !== 'No certificate' ? `<p><strong>Certificate:</strong></p><img src="/static/image/${productData.certificate}" alt="Certificate" style="max-width: 200px; max-height: 200px;">` : '';
            const expiryHtml = productData.expiry_date ? `<p><strong>Expiry Date:</strong> ${formatExpiryDate(productData.expiry_date)}</p>` : '';
            const freshnessHtml = productData.freshness_days ? `<p><strong>Freshness Days:</strong> ${productData.freshness_days}</p>` : '';
            const hasTransfers = productData.blockchainHistory && productData.blockchainHistory.some(item => item.type === 'transfer');
            document.getElementById('productDetails').innerHTML = `
                <h2>Product Details</h2>
                <p><strong>Name:</strong> ${productData.name}</p>
                <p><strong>Producer Name:</strong> ${productData.producer_name || 'N/A'}</p>
                <p><strong>Production Date:</strong> ${new Date(productData.production_date).toLocaleDateString()}</p>
                ${expiryHtml}
                ${freshnessHtml}
                <p><strong>Location:</strong> ${productData.village}, ${productData.mandal}, ${productData.district}, ${productData.state}</p>
                ${imageHtml}
                ${certificateHtml}
                ${historyHtml}
                ${hasTransfers ? `<button onclick="showVendorLocations('${productData._id}')" style="margin-top: 10px; background-color: #17a2b8; color: white; padding: 8px 15px; border: none; border-radius: 4px; cursor: pointer;">Track Vendor Locations</button>` : ''}
            `;
            document.getElementById('message').textContent = '';
        } else {
            document.getElementById('message').textContent = 'Product not found.';
        }
    })
    .catch(error => {
        console.error('Fetch product data error:', error);
        showTemporaryMessage('message', 'Failed to load product data.');
    });
}

// Manual product ID entry button
document.getElementById('manualBtn')?.addEventListener('click', fetchProductDetails);

// Allow Enter key to submit
document.getElementById('manualProductId')?.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
        fetchProductDetails();
    }
});

// Profile icon click handler
document.getElementById('profileIcon')?.addEventListener('click', async function() {
    const dropdown = document.getElementById('profileDropdown');
    if (dropdown.style.display === 'block') {
        dropdown.style.display = 'none';
    } else {
        try {
            const response = await fetch(`${API_BASE_URL}/api/me`, { credentials: 'include' });
            const data = await response.json();
            if (data.user) {
                document.getElementById('profileUsername').textContent = data.user.username;
                let type = data.user.type;
                if (type === 'producer') type = 'Farmer';
                else type = type.charAt(0).toUpperCase() + type.slice(1);
                document.getElementById('profileType').textContent = type;
                dropdown.style.display = 'block';
            }
        } catch (error) {
            console.error('Fetch profile error:', error);
        }
    }
});

// Edit profile button
document.getElementById('editProfileBtn')?.addEventListener('click', function() {
    document.getElementById('profileView').style.display = 'none';
    document.getElementById('profileEdit').style.display = 'block';
    // Populate edit fields
    document.getElementById('editUsername').value = document.getElementById('profileUsername').textContent;
    document.getElementById('editType').value = document.getElementById('profileType').textContent.toLowerCase();
});

// Save profile
document.getElementById('saveProfileBtn')?.addEventListener('click', async function() {
    const username = document.getElementById('editUsername').value;
    const oldPassword = document.getElementById('editOldPassword').value;
    const password = document.getElementById('editPassword').value;
    const type = document.getElementById('editType').value;
    if (password && !oldPassword) {
        alert('Old password is required to change password');
        return;
    }
    try {
        const response = await fetch(`${API_BASE_URL}/api/me`, {
            method: "PUT",
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, oldPassword, password, type }),
            credentials: 'include'
        });
        const data = await response.json();
        if (response.ok) {
            document.getElementById('profileUsername').textContent = data.user.username;
            let type = data.user.type;
            if (type === 'producer') type = 'Farmer';
            else type = type.charAt(0).toUpperCase() + type.slice(1);
            document.getElementById('profileType').textContent = type;
            document.getElementById('profileView').style.display = 'block';
            document.getElementById('profileEdit').style.display = 'none';
            showTemporaryMessage('dashboardMessage', 'Profile updated successfully!');
        } else {
            alert('Error updating profile: ' + data.error);
        }
    } catch (error) {
        console.error('Update profile error:', error);
        alert('Failed to update profile');
    }
});

// Cancel edit
document.getElementById('cancelEditBtn')?.addEventListener('click', function() {
    document.getElementById('profileView').style.display = 'block';
    document.getElementById('profileEdit').style.display = 'none';
});

// Close dropdown when clicking outside
document.addEventListener('click', function(e) {
    const icon = document.getElementById('profileIcon');
    const dropdown = document.getElementById('profileDropdown');
    if (icon && dropdown && !icon.contains(e.target) && !dropdown.contains(e.target)) {
        dropdown.style.display = 'none';
        // Reset to view if in edit
        document.getElementById('profileView').style.display = 'block';
        document.getElementById('profileEdit').style.display = 'none';
    }
});

// Add a "Cancel" button to the product form
const productForm = document.getElementById('productForm');
if (productForm) {
    const submitBtn = productForm.querySelector('button[type="submit"]');
    if (submitBtn) {
        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button'; // Prevent form submission
        cancelBtn.textContent = 'Cancel';
        cancelBtn.id = 'cancelProductFormBtn';

        // Basic styling to make it look like a button
        Object.assign(cancelBtn.style, {
            marginLeft: '10px',
            padding: '10px 15px',
            backgroundColor: '#6c757d', // A neutral grey color
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
        });

        cancelBtn.addEventListener('click', () => {
            // Clear all form fields
            productForm.reset();

            // If the form was in edit mode, reset it
            if (isEditing) {
                isEditing = false;
                editingProductId = null;
                submitBtn.textContent = 'Add Product';
            }
        });

        // Insert the cancel button after the submit button
        submitBtn.insertAdjacentElement('afterend', cancelBtn);
    }
}

// Helper functions for Map Picker
function loadLeafletResources(callback) {
    if (window.L) {
        callback();
        return;
    }
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(link);

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = callback;
    document.head.appendChild(script);
}

function showMapPicker(onConfirm) {
    const modal = document.createElement('div');
    Object.assign(modal.style, {
        position: 'fixed', top: '0', left: '0', width: '100%', height: '100%',
        backgroundColor: 'rgba(0,0,0,0.9)', zIndex: '10000', display: 'flex',
        flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
    });

    const mapDiv = document.createElement('div');
    mapDiv.id = 'leaflet-map-picker';
    Object.assign(mapDiv.style, {
        width: '90%', height: '80%', borderRadius: '8px', marginBottom: '10px', backgroundColor: 'white', position: 'relative'
    });

    const locatingMsg = document.createElement('div');
    locatingMsg.textContent = "Acquiring current location...";
    Object.assign(locatingMsg.style, {
        position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
        zIndex: '1000', backgroundColor: 'rgba(255, 255, 255, 0.9)', padding: '15px', borderRadius: '5px',
        fontWeight: 'bold', boxShadow: '0 2px 10px rgba(0,0,0,0.2)'
    });
    mapDiv.appendChild(locatingMsg);

    const locateBtn = document.createElement('button');
    locateBtn.innerHTML = '🎯';
    locateBtn.title = "Current Location";
    Object.assign(locateBtn.style, {
        position: 'absolute', bottom: '20px', right: '20px', zIndex: '1000',
        width: '50px', height: '50px', backgroundColor: 'white', border: 'none',
        borderRadius: '50%', cursor: 'pointer', fontSize: '24px', boxShadow: '0 2px 5px rgba(0,0,0,0.3)',
        display: 'flex', alignItems: 'center', justifyContent: 'center'
    });
    mapDiv.appendChild(locateBtn);

    const btnContainer = document.createElement('div');
    
    const confirmBtn = document.createElement('button');
    confirmBtn.textContent = 'Confirm Location';
    Object.assign(confirmBtn.style, {
        padding: '10px 20px', backgroundColor: '#28a745', color: 'white',
        border: 'none', borderRadius: '4px', cursor: 'pointer', marginRight: '10px', fontSize: '16px'
    });

    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = 'Cancel';
    Object.assign(cancelBtn.style, {
        padding: '10px 20px', backgroundColor: '#dc3545', color: 'white',
        border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '16px'
    });

    btnContainer.appendChild(confirmBtn);
    btnContainer.appendChild(cancelBtn);
    modal.appendChild(mapDiv);
    modal.appendChild(btnContainer);
    document.body.appendChild(modal);

    const map = L.map('leaflet-map-picker').setView([20.5937, 78.9629], 5);
    L.tileLayer('https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
    }).addTo(map);

    L.DomEvent.disableClickPropagation(locateBtn);
    let marker;
    let accuracyCircle;
    let watchId;
    let isManualSelection = false;

    function setLocation(lat, lng, accuracy) {
        if (marker) map.removeLayer(marker);
        if (accuracyCircle) map.removeLayer(accuracyCircle);

        marker = L.marker([lat, lng], {draggable: true}).addTo(map);
        
        if (accuracy) {
            accuracyCircle = L.circle([lat, lng], {
                radius: accuracy,
                color: '#136AEC',
                fillColor: '#136AEC',
                fillOpacity: 0.15,
                weight: 1
            }).addTo(map);
        }

        if (!isManualSelection) {
            if (accuracy && accuracy > 50) {
                map.fitBounds(accuracyCircle.getBounds(), {maxZoom: 18});
            } else {
                map.setView([lat, lng], 18);
            }
        }
        
        marker.on('dragstart', () => {
            isManualSelection = true;
            if (watchId) { navigator.geolocation.clearWatch(watchId); watchId = null; }
            if (accuracyCircle) map.removeLayer(accuracyCircle);
        });
    }

    if (navigator.geolocation) {
        const startWatch = (highAccuracy) => {
            if (watchId) navigator.geolocation.clearWatch(watchId);
            watchId = navigator.geolocation.watchPosition(pos => {
                if (!isManualSelection) {
                    if (locatingMsg.parentNode) locatingMsg.remove();
                    setLocation(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
                }
            }, err => {
                console.error(err);
                if (locatingMsg.parentNode) {
                    if (err.code === 1) {
                        locatingMsg.remove();
                        alert('Location access denied. Please pick manually.');
                    } else if (err.code === 3 && highAccuracy) {
                        // Timeout on high accuracy, try low accuracy
                        console.log('High accuracy timed out, switching to low accuracy');
                        startWatch(false);
                    } else if (err.code === 3) {
                        locatingMsg.textContent = "Location search timed out. Please pick manually.";
                        setTimeout(() => locatingMsg.remove(), 3000);
                    }
                }
            }, { enableHighAccuracy: highAccuracy, timeout: 10000, maximumAge: 0 });
        };
        startWatch(true);
    } else {
        if (locatingMsg.parentNode) locatingMsg.remove();
    }

    map.on('click', function(e) {
        isManualSelection = true;
        if (watchId) { navigator.geolocation.clearWatch(watchId); watchId = null; }
        if (accuracyCircle) map.removeLayer(accuracyCircle);
        setLocation(e.latlng.lat, e.latlng.lng);
    });

    map.on('dragstart', function() {
        isManualSelection = true;
        if (watchId) { navigator.geolocation.clearWatch(watchId); watchId = null; }
        if (accuracyCircle) map.removeLayer(accuracyCircle);
    });

    locateBtn.onclick = () => {
        if (navigator.geolocation) {
            isManualSelection = false;
            locateBtn.innerHTML = '⏳';
            if (accuracyCircle) map.removeLayer(accuracyCircle);
            
            // Stop existing watch if any
            if (watchId) { navigator.geolocation.clearWatch(watchId); watchId = null; }

            const doLocate = (highAccuracy) => {
                navigator.geolocation.getCurrentPosition(pos => {
                    locateBtn.innerHTML = '🎯';
                    setLocation(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
                    
                    // Restart watch to keep tracking
                    watchId = navigator.geolocation.watchPosition(p => {
                        if (!isManualSelection) setLocation(p.coords.latitude, p.coords.longitude, p.coords.accuracy);
                    }, e => console.error(e), { enableHighAccuracy: highAccuracy, timeout: 10000, maximumAge: 0 });

                }, err => {
                    console.error(err);
                    if (err.code === 3 && highAccuracy) {
                        doLocate(false); // Retry with low accuracy
                    } else {
                        locateBtn.innerHTML = '🎯';
                        alert('Could not get current location: ' + err.message);
                    }
                }, { enableHighAccuracy: highAccuracy, timeout: 10000, maximumAge: 0 });
            };
            doLocate(true);
        }
    };

    confirmBtn.onclick = () => {
        if (watchId) { navigator.geolocation.clearWatch(watchId); watchId = null; }
        if (marker) {
            const pos = marker.getLatLng();
            onConfirm(pos.lat, pos.lng);
            document.body.removeChild(modal);
        } else {
            alert('Please select a location on the map');
        }
    };

    cancelBtn.onclick = () => {
        if (watchId) { navigator.geolocation.clearWatch(watchId); watchId = null; }
        document.body.removeChild(modal);
    };
}

// Function to automatically fill location using GPS
async function autoFillLocation() {
    if (!navigator.geolocation) {
        alert('Geolocation is not supported by this browser.');
        return;
    }

    // Set loading text
    document.getElementById('village').value = "Fetching location...";
    document.getElementById('mandal').value = "Fetching location...";
    document.getElementById('district').value = "Fetching location...";
    document.getElementById('state').value = "Fetching location...";

    navigator.geolocation.getCurrentPosition(async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;

        try {
            const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`);
            const data = await response.json();
            if (data) {
                const state = data.principalSubdivision;
                let district = '';
                let mandal = '';
                let village = data.locality || data.city || '';

                if (data.localityInfo && data.localityInfo.administrative) {
                    const admins = data.localityInfo.administrative.sort((a, b) => a.order - b.order);
                    const subAdmins = admins.filter(a => 
                        a.name !== data.countryName && 
                        a.name !== data.principalSubdivision
                    );

                    if (subAdmins.length > 0) district = subAdmins[0].name;
                    if (subAdmins.length > 1) mandal = subAdmins[1].name;
                    if (!village && subAdmins.length > 2) {
                        village = subAdmins[subAdmins.length - 1].name;
                    }
                }
                
                document.getElementById('village').value = village;
                document.getElementById('mandal').value = mandal;
                document.getElementById('district').value = district;
                document.getElementById('state').value = state;
            } else {
                alert('Unable to fetch address details.');
                ['village', 'mandal', 'district', 'state'].forEach(id => document.getElementById(id).value = '');
            }
        } catch (error) {
            console.error('Reverse geocode error:', error);
            alert('Error fetching location details.');
            ['village', 'mandal', 'district', 'state'].forEach(id => document.getElementById(id).value = '');
        }
    }, (error) => {
        console.error('Geolocation error:', error);
        let message = 'Unable to retrieve your location.';
        if (error.code === 1) {
            message += ' Please allow location access.';
        } else if (error.code === 2) {
            message += ' Location information is unavailable.';
        } else if (error.code === 3) {
            message += ' Location request timed out.';
        }
        alert(message);
        ['village', 'mandal', 'district', 'state'].forEach(id => document.getElementById(id).value = '');
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
}

// Camera capture functionality
document.getElementById('captureBtn')?.addEventListener('click', async function() {
    const video = document.getElementById('video');
    const canvas = document.getElementById('canvas');
    const imageInput = document.getElementById('image');

    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        video.srcObject = stream;
        video.muted = true; // To allow autoplay
        video.style.display = 'block';
        await video.play();

        // Remove existing capture button if it exists
        const existingBtn = document.getElementById('dynamicCaptureBtn');
        if (existingBtn) {
            existingBtn.remove();
        }

        // Create capture button
        const captureButton = document.createElement('button');
        captureButton.id = 'dynamicCaptureBtn';
        captureButton.textContent = 'Capture';
        captureButton.type = 'button';
        video.parentNode.insertBefore(captureButton, video.nextSibling);

        captureButton.addEventListener('click', async function() {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(video, 0, 0);

            // Stop stream
            stream.getTracks().forEach(track => track.stop());
            video.style.display = 'none';
            captureButton.remove();

            // Convert to blob and set to file input
            canvas.toBlob(async function(blob) {
                const file = new File([blob], 'captured_image.jpg', { type: 'image/jpeg' });
                const dt = new DataTransfer();
                dt.items.add(file);
                imageInput.files = dt.files;

                // Autofill production date
                const today = new Date().toISOString().split('T')[0];
                document.getElementById('productionDate').value = today;

                // Automatically fill location using GPS
                autoFillLocation();
            }, 'image/jpeg');
        });
    } catch (error) {
        console.error('Camera access error:', error);
        alert('Camera access denied or not supported.');
    }
});

// Helper function to show a confirmation modal
function showConfirmationModal(message, onConfirm) {
    let modal = document.getElementById('confirmationModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'confirmationModal';
        Object.assign(modal.style, {
            position: 'fixed', zIndex: '10001', left: '0', top: '0', width: '100%', height: '100%',
            overflow: 'auto', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex',
            justifyContent: 'center', alignItems: 'center'
        });
        
        const modalContent = document.createElement('div');
        Object.assign(modalContent.style, {
            backgroundColor: '#fff', padding: '20px', border: '1px solid #888', width: '90%',
            maxWidth: '400px', borderRadius: '8px', boxShadow: '0 4px 8px rgba(0,0,0,0.1)', textAlign: 'center'
        });

        const msgPara = document.createElement('p');
        msgPara.id = 'confirmationMessage';
        Object.assign(msgPara.style, { marginBottom: '20px', fontSize: '16px' });

        const btnContainer = document.createElement('div');
        Object.assign(btnContainer.style, { display: 'flex', justifyContent: 'center', gap: '10px' });

        const yesBtn = document.createElement('button');
        yesBtn.id = 'confirmYesBtn';
        yesBtn.textContent = 'Yes';
        Object.assign(yesBtn.style, {
            padding: '8px 20px', backgroundColor: '#28a745', color: 'white', border: 'none',
            borderRadius: '4px', cursor: 'pointer'
        });

        const noBtn = document.createElement('button');
        noBtn.id = 'confirmNoBtn';
        noBtn.textContent = 'No';
        Object.assign(noBtn.style, {
            padding: '8px 20px', backgroundColor: '#dc3545', color: 'white', border: 'none',
            borderRadius: '4px', cursor: 'pointer'
        });
        
        noBtn.onclick = () => modal.style.display = 'none';

        btnContainer.appendChild(yesBtn);
        btnContainer.appendChild(noBtn);
        modalContent.appendChild(msgPara);
        modalContent.appendChild(btnContainer);
        modal.appendChild(modalContent);
        document.body.appendChild(modal);
    }

    const modalElement = document.getElementById('confirmationModal');
    document.getElementById('confirmationMessage').textContent = message;
    
    const yesBtn = document.getElementById('confirmYesBtn');
    // Clone to remove old event listeners
    const newYesBtn = yesBtn.cloneNode(true);
    yesBtn.parentNode.replaceChild(newYesBtn, yesBtn);
    
    newYesBtn.onclick = () => {
        modalElement.style.display = 'none';
        onConfirm();
    };

    modalElement.style.display = 'flex';
}
