// Authentication functionality for login and signup pages
class Auth {
    constructor() {
        this.init();
    }

    init() {
        this.setupLoginForm();
        this.setupSignupForm();
        this.checkAuthentication();
        this.setupPasswordToggle();
    }

    // Check if user is already authenticated
    async checkAuthentication() {
        try {
            const response = await fetch('/api/user');
            if (response.ok) {
                window.location.href = '/dashboard';
            }
        } catch (error) {
            // User is not authenticated, stay on current page
        }
    }

    setupLoginForm() {
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                await this.handleLogin();
            });
        }
    }

    setupSignupForm() {
        const signupForm = document.getElementById('signupForm');
        if (signupForm) {
            signupForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                await this.handleSignup();
            });
        }
    }

    setupPasswordToggle() {
        // Add password toggle functionality if needed
        const passwordInputs = document.querySelectorAll('input[type="password"]');
        passwordInputs.forEach(input => {
            const parent = input.parentElement;
            const toggleBtn = document.createElement('button');
            toggleBtn.type = 'button';
            toggleBtn.className = 'absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700';
            toggleBtn.innerHTML = '<i data-feather="eye" class="w-4 h-4"></i>';
            
            parent.style.position = 'relative';
            input.style.paddingRight = '2.5rem';
            parent.appendChild(toggleBtn);
            
            toggleBtn.addEventListener('click', () => {
                const type = input.getAttribute('type') === 'password' ? 'text' : 'password';
                input.setAttribute('type', type);
                toggleBtn.innerHTML = type === 'password' ? 
                    '<i data-feather="eye" class="w-4 h-4"></i>' : 
                    '<i data-feather="eye-off" class="w-4 h-4"></i>';
                feather.replace();
            });
        });
    }

    async handleLogin() {
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const errorDiv = document.getElementById('errorMessage');
        const submitBtn = document.querySelector('#loginForm button[type="submit"]');
        const originalText = submitBtn.innerHTML;

        // Show loading state
        submitBtn.innerHTML = '<i data-feather="loader" class="w-4 h-4 mr-2 animate-spin"></i>Signing In...';
        submitBtn.disabled = true;
        feather.replace();

        try {
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ email, password }),
            });

            const data = await response.json();

            if (data.success) {
                this.showMessage('Login successful! Redirecting...', 'success');
                setTimeout(() => {
                    window.location.href = '/dashboard';
                }, 1000);
            } else {
                this.showError(errorDiv, data.error);
            }
        } catch (error) {
            this.showError(errorDiv, 'Login failed. Please check your connection and try again.');
        } finally {
            // Reset button state
            submitBtn.innerHTML = originalText;
            submitBtn.disabled = false;
            feather.replace();
        }
    }

    async handleSignup() {
        const firstName = document.getElementById('firstName').value;
        const lastName = document.getElementById('lastName').value;
        const email = document.getElementById('email').value;
        const phone = document.getElementById('phone').value;
        const password = document.getElementById('password').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        const errorDiv = document.getElementById('errorMessage');
        const submitBtn = document.querySelector('#signupForm button[type="submit"]');
        const originalText = submitBtn.innerHTML;

        // Show loading state
        submitBtn.innerHTML = '<i data-feather="loader" class="w-4 h-4 mr-2 animate-spin"></i>Creating Account...';
        submitBtn.disabled = true;
        feather.replace();

        // Validate passwords match
        if (password !== confirmPassword) {
            this.showError(errorDiv, 'Passwords do not match');
            submitBtn.innerHTML = originalText;
            submitBtn.disabled = false;
            feather.replace();
            return;
        }

        // Validate password length
        if (password.length < 6) {
            this.showError(errorDiv, 'Password must be at least 6 characters long');
            submitBtn.innerHTML = originalText;
            submitBtn.disabled = false;
            feather.replace();
            return;
        }

        try {
            const response = await fetch('/api/signup', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    firstName,
                    lastName,
                    email,
                    phone,
                    password
                }),
            });

            const data = await response.json();

            if (data.success) {
                this.showMessage('Account created successfully! Redirecting...', 'success');
                setTimeout(() => {
                    window.location.href = '/dashboard';
                }, 1500);
            } else {
                this.showError(errorDiv, data.error);
            }
        } catch (error) {
            this.showError(errorDiv, 'Signup failed. Please check your connection and try again.');
        } finally {
            submitBtn.innerHTML = originalText;
            submitBtn.disabled = false;
            feather.replace();
        }
    }

    showError(errorDiv, message) {
        if (errorDiv) {
            errorDiv.textContent = message;
            errorDiv.className = 'mt-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg text-center';
            errorDiv.classList.remove('hidden');
            
            // Auto-hide after 5 seconds
            setTimeout(() => {
                errorDiv.classList.add('hidden');
            }, 5000);
        }
    }

    showMessage(message, type = 'success') {
        const colors = {
            success: 'bg-green-100 border-green-400 text-green-700',
            error: 'bg-red-100 border-red-400 text-red-700',
            info: 'bg-blue-100 border-blue-400 text-blue-700'
        };

        // Remove existing message
        const existingMessage = document.getElementById('auth-message');
        if (existingMessage) {
            existingMessage.remove();
        }

        const messageDiv = document.createElement('div');
        messageDiv.id = 'auth-message';
        messageDiv.className = `fixed top-4 right-4 p-4 border rounded-lg ${colors[type]} z-50`;
        messageDiv.textContent = message;

        document.body.appendChild(messageDiv);
        
        // Auto-remove after 3 seconds
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.remove();
            }
        }, 3000);
    }

    // Demo account auto-fill for testing
    setupDemoAccounts() {
        const demoAccounts = [
            { email: 'demo@quickpay.com', password: 'password123' },
            { email: 'test@quickpay.com', password: 'password123' }
        ];

        // Add quick fill buttons for demo accounts
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            const demoContainer = document.createElement('div');
            demoContainer.className = 'mt-4 space-y-2';
            demoContainer.innerHTML = `
                <p class="text-sm text-gray-600 text-center">Quick Test:</p>
                <div class="flex space-x-2 justify-center">
                    ${demoAccounts.map((account, index) => `
                        <button type="button" class="demo-account text-xs bg-gray-200 hover:bg-gray-300 text-gray-700 px-2 py-1 rounded" data-email="${account.email}" data-password="${account.password}">
                            Demo ${index + 1}
                        </button>
                    `).join('')}
                </div>
            `;
            
            loginForm.appendChild(demoContainer);

            // Add click handlers for demo buttons
            document.querySelectorAll('.demo-account').forEach(btn => {
                btn.addEventListener('click', () => {
                    document.getElementById('email').value = btn.dataset.email;
                    document.getElementById('password').value = btn.dataset.password;
                });
            });
        }
    }
}

// Initialize auth when page loads
document.addEventListener('DOMContentLoaded', () => {
    const auth = new Auth();
    auth.setupDemoAccounts();
});