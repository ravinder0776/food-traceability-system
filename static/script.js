// Database integration: No localStorage initialization needed, data is handled by server API

// Redirect to localhost if accessed via file:// to enable session cookies


// Registration
document.getElementById('registerForm')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    const username = document.getElementById('regUsername').value;
    const password = document.getElementById('regPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const producerType = document.getElementById('producerType').value;
    if (password !== confirmPassword) {
        document.getElementById('message').textContent = 'Passwords do not match.';
        return;
    }
    try {
        const response = await fetch("http://localhost:3000/api/register", {
             method: "POST", 
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, type: 'producer' })
        });
        const data = await response.json();
        if (response.ok) {
            document.getElementById('message').textContent = data.message;
            setTimeout(() => window.location.href = 'producer.html', 2000);
        } else {
            document.getElementById('message').textContent = data.error;
        }
    } catch (error) {
        console.error('Registration error:', error);
        document.getElementById('message').textContent = 'Registration failed. Please check console for details.';
    }
});

// Producer login on producer.html
document.getElementById('producerLoginForm')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();

    // Basic validation
    if (!username || !password) {
        document.getElementById('message').textContent = 'Please enter both username and password.';
        return;
    }

    // Check for potentially problematic characters
    const forbiddenChars = /["\\]/;
    if (forbiddenChars.test(username) || forbiddenChars.test(password)) {
        document.getElementById('message').textContent = 'Username and password cannot contain quotes or backslashes.';
        return;
    }

    const loginData = { username, password, type: 'producer' };
    console.log('Sending login data:', loginData); // Debug log

    try {
        const response = await fetch("http://localhost:3000/api/login", {
            method: "POST",
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(loginData),
            credentials: 'include'
        });
        const data = await response.json();
        if (response.ok) {
            document.querySelector('.container').style.display = 'none';
            document.getElementById('dashboard').style.display = 'block';
            displayPreviousProducts();
        } else {
            document.getElementById('dashboardMessage').textContent = data.error;
        }
    } catch (error) {
        console.error('Login error:', error);
        document.getElementById('message').textContent = 'Login failed. Please check console for details.';
    }
});

// Check if producer is already logged in on producer.html
if (window.location.pathname.endsWith('producer.html')) {
    // Check if user is logged in
    fetch("http://localhost:3000/api/me", {
        credentials: 'include'
    })
    .then(response => response.json())
    .then(data => {
        if (data.user && data.user.type === 'producer') {
            document.querySelector('.container').style.display = 'none';
            document.getElementById('dashboard').style.display = 'block';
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

// Home page buttons
document.getElementById('producerBtn')?.addEventListener('click', function() {
    localStorage.removeItem('loggedInUser');
    window.location.href = 'producer.html';
});

document.getElementById('customerBtn')?.addEventListener('click', function() {
    window.location.href = 'customer.html';
});

// Product form submission
document.getElementById('productForm')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    // Since session is server-side, assume user is logged in if dashboard is visible
    // In a real app, you might check session via API
    const productData = {
        name: document.getElementById('productName').value,
        productionDate: document.getElementById('productionDate').value,
        expiryDate: document.getElementById('expiryDate').value,
        freshnessDays: document.getElementById('freshnessDays').value,
        village: document.getElementById('village').value,
        mandal: document.getElementById('mandal').value,
        district: document.getElementById('district').value,
        state: document.getElementById('state').value,
        image: document.getElementById('image').files[0]?.name || 'No image'
    };
    try {
        const response = await fetch("http://localhost:3000/api/products", {
            method: "POST",
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(productData),
            credentials: 'include'
        });
        const data = await response.json();
        if (response.ok) {
            // Generate QR code (simplified, in real app use a library)
            document.getElementById('qrCode').innerHTML = `<p>QR Code for Product ID: ${data.productId}</p><img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(data.productId)}" alt="QR Code" onerror="this.style.display='none'; this.nextSibling.style.display='block';"><p style="display:none;">QR Code data: ${data.productId}</p>`;
            document.getElementById('dashboardMessage').textContent = 'Product added successfully!';
            // Refresh the product list
            displayPreviousProducts();
        } else {
            document.getElementById('dashboardMessage').textContent = data.error;
        }
    } catch (error) {
        console.error('Product add error:', error);
        document.getElementById('dashboardMessage').textContent = 'Failed to add product. Please check console for details.';
    }
});

// Function to display previous products for the logged-in producer
async function displayPreviousProducts() {
    // Since session is server-side, assume user is logged in if dashboard is visible
    // In a real app, you might check session via API
    const productsList = document.getElementById('productsList');
    if (!productsList) return;
    productsList.innerHTML = '<h2>Your Previous Products</h2>';
    try {
        const response = await fetch("http://localhost:3000/api/products", {
            credentials: 'include'
        });
        const products = await response.json();
        if (response.ok) {
            if (products.length === 0) {
                productsList.innerHTML += '<p>No products added yet.</p>';
            } else {
                products.forEach(product => {
                    productsList.innerHTML += `
                        <div class="product-item">
                            <h3>${product.name}</h3>
                            <p><strong>Production Date:</strong> ${product.production_date}</p>
                            <p><strong>Expiry Date:</strong> ${product.expiry_date}</p>
                            <p><strong>Freshness Days:</strong> ${product.freshness_days}</p>
                            <p><strong>Location:</strong> ${product.village}, ${product.mandal}, ${product.district}, ${product.state}</p>
                            <p><strong>Image:</strong> ${product.image}</p>
                            <p><strong>Product ID:</strong> ${product.id}</p>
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

// Load previous products on producer page load
// Note: displayPreviousProducts() is already called in the session check above

// Home page logic
if (window.location.pathname.endsWith('home.html')) {
    // No login required, just show buttons
}

// Scan QR code (simplified, in real app use camera API)
document.getElementById('scanBtn')?.addEventListener('click', async function() {
    const productId = prompt('Enter Product ID from QR Code:');
    if (productId) {
        try {
            const response = await fetch(`http://localhost:3000/api/products/${productId}`);
            const productData = await response.json();
            if (response.ok) {
                document.getElementById('productDetails').innerHTML = `
                    <h2>Product Details</h2>
                    <p><strong>Name:</strong> ${productData.name}</p>
                    <p><strong>Production Date:</strong> ${productData.production_date}</p>
                    <p><strong>Expiry Date:</strong> ${productData.expiry_date}</p>
                    <p><strong>Freshness Days:</strong> ${productData.freshness_days}</p>
                    <p><strong>Location:</strong> ${productData.village}, ${productData.mandal}, ${productData.district}, ${productData.state}</p>
                    <p><strong>Image:</strong> ${productData.image}</p>
                `;
            } else {
                document.getElementById('message').textContent = productData.error;
            }
        } catch (error) {
            console.error('Scan QR error:', error);
            document.getElementById('message').textContent = 'Product not found. Please check console for details.';
        }
    }
});
