// Complete Dashboard functionality with all features
class Dashboard {
    constructor() {
        this.currentUser = null;
        this.currentBalance = 0;
        this.forexRates = {};
        this.schools = {};
        this.currentConversion = null;
        this.init();
    }

    async init() {
        await this.loadUserData();
        this.setupEventListeners();
        this.initBanking();
        this.loadDashboardContent();
        feather.replace();
    }

    async loadUserData() {
        try {
            const response = await fetch('/api/user');
            if (!response.ok) {
                throw new Error('Not authenticated');
            }
            
            const data = await response.json();
            this.currentUser = data.user;
            this.currentBalance = parseFloat(data.user.balance);
            
            this.updateUserInterface();
            await this.loadBalance();
            await this.loadRecentTransactions();
        } catch (error) {
            window.location.href = '/login';
        }
    }

    updateUserInterface() {
        // Update user info in header
        document.getElementById('userName').textContent = 
            `${this.currentUser.first_name} ${this.currentUser.last_name}`;
        document.getElementById('userAccount').textContent = 
            `Account: ${this.currentUser.account_number}`;
        document.getElementById('accountNumber').textContent = 
            this.currentUser.account_number;
    }

    async loadBalance() {
        try {
            const response = await fetch('/api/balance');
            const data = await response.json();
            this.currentBalance = data.balance;
            this.animateBalance(this.currentBalance);
        } catch (error) {
            console.error('Error loading balance:', error);
        }
    }

    animateBalance(targetBalance) {
        const balanceElement = document.querySelector('.count-up');
        if (!balanceElement) return;
        
        const duration = 1500;
        const steps = 60;
        const step = targetBalance / steps;
        let current = 0;
        
        const timer = setInterval(() => {
            current += step;
            if (current >= targetBalance) {
                current = targetBalance;
                clearInterval(timer);
            }
            balanceElement.textContent = Math.floor(current).toLocaleString();
        }, duration / steps);
    }

    async loadRecentTransactions() {
        try {
            const response = await fetch('/api/transactions');
            const transactions = await response.json();
            
            const container = document.getElementById('recentTransactions');
            if (!container) return;
            
            if (transactions.length === 0) {
                container.innerHTML = `
                    <div class="text-center py-8 text-gray-500 dark:text-gray-400">
                        <i data-feather="file-text" class="w-12 h-12 mx-auto mb-2 opacity-50"></i>
                        <p>No transactions yet</p>
                    </div>
                `;
                feather.replace();
                return;
            }
            
            container.innerHTML = transactions.slice(0, 5).map(transaction => `
                <div class="transaction-item bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm flex items-center">
                    <div class="w-10 h-10 rounded-full ${
                        transaction.amount > 0 ? 'bg-green-100 dark:bg-green-900' : 'bg-red-100 dark:bg-red-900'
                    } flex items-center justify-center mr-3">
                        <i data-feather="${
                            this.getTransactionIcon(transaction.type)
                        }" class="${transaction.amount > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}"></i>
                    </div>
                    <div class="flex-1">
                        <h3 class="font-medium text-gray-800 dark:text-white">${transaction.description}</h3>
                        <p class="text-xs text-gray-500 dark:text-gray-400">${new Date(transaction.created_at).toLocaleDateString()}</p>
                    </div>
                    <div class="text-right">
                        <p class="font-medium ${
                            transaction.amount > 0 ? 'text-green-600' : 'text-red-600'
                        }">${transaction.amount > 0 ? '+' : ''}₦${Math.abs(transaction.amount).toLocaleString()}</p>
                    </div>
                </div>
            `).join('');
            
            feather.replace();
        } catch (error) {
            console.error('Error loading transactions:', error);
        }
    }

    // Event Listeners
    setupEventListeners() {
        // Tab navigation
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tab = e.currentTarget.dataset.tab;
                this.switchTab(tab);
            });
        });

        // Tab switch buttons
        document.querySelectorAll('.tab-switch').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tab = e.currentTarget.dataset.tab;
                this.switchTab(tab);
            });
        });

        // Quick actions
        document.querySelectorAll('.quick-action').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const action = e.currentTarget.dataset.action;
                this.handleQuickAction(action);
            });
        });

        // Logout
        document.getElementById('logoutBtn').addEventListener('click', () => {
            this.handleLogout();
        });

        // Theme toggle
        document.querySelector('.theme-toggle').addEventListener('click', () => {
            this.toggleTheme();
        });
    }

    // Tab Management
    switchTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            if (btn.dataset.tab === tabName) {
                btn.classList.add('bg-primary-100', 'text-primary-700', 'dark:bg-primary-900', 'dark:text-primary-300');
                btn.classList.remove('text-gray-600', 'hover:text-gray-800', 'dark:text-gray-400', 'dark:hover:text-gray-200');
            } else {
                btn.classList.remove('bg-primary-100', 'text-primary-700', 'dark:bg-primary-900', 'dark:text-primary-300');
                btn.classList.add('text-gray-600', 'hover:text-gray-800', 'dark:text-gray-400', 'dark:hover:text-gray-200');
            }
        });

        // Update tab content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.add('hidden');
        });
        document.getElementById(`${tabName}-tab`).classList.remove('hidden');

        // Load tab-specific content
        this.loadTabContent(tabName);
    }

    async loadTabContent(tabName) {
        switch (tabName) {
            case 'forex':
                await this.loadForexTab();
                break;
            case 'school':
                await this.loadSchoolTab();
                break;
            case 'transactions':
                await this.loadTransactionsTab();
                break;
            case 'dashboard':
            default:
                await this.loadRecentTransactions();
                break;
        }
    }

    // Quick Actions
    handleQuickAction(action) {
        switch (action) {
            case 'transfer':
                this.openTransferModal();
                break;
            case 'withdraw':
                this.openWithdrawModal();
                break;
            case 'airtime':
                this.openAirtimeModal();
                break;
        }
    }

    // Banking Operations
    initBanking() {
        this.setupBankingEventListeners();
    }

    setupBankingEventListeners() {
        // Transfer form
        const transferForm = document.getElementById('transferForm');
        if (transferForm) {
            transferForm.addEventListener('submit', (e) => this.handleTransfer(e));
        }
    }

    async handleTransfer(e) {
        e.preventDefault();
        
        const amount = parseFloat(document.getElementById('transferAmount').value);
        const recipient = document.getElementById('transferRecipient').value;
        const description = document.getElementById('transferDescription').value;

        if (!amount || amount <= 0) {
            this.showMessage('Please enter a valid amount', 'error');
            return;
        }

        if (!recipient) {
            this.showMessage('Please enter recipient account number', 'error');
            return;
        }

        try {
            const response = await fetch('/api/transfer', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    amount: amount,
                    recipient: recipient,
                    description: description
                }),
            });

            const data = await response.json();

            if (data.success) {
                this.showMessage('Transfer successful!', 'success');
                this.closeModal('transferModal');
                // Clear form
                document.getElementById('transferForm').reset();
                // Refresh balance and transactions
                await this.loadBalance();
                await this.loadRecentTransactions();
            } else {
                this.showMessage('Transfer failed: ' + data.error, 'error');
            }
        } catch (error) {
            this.showMessage('Transfer failed: ' + error.message, 'error');
        }
    }

    openTransferModal() {
        document.getElementById('transferModal').classList.remove('hidden');
    }

    openWithdrawModal() {
        this.createModal('withdrawModal', 'Withdraw Cash', `
            <form id="withdrawForm" class="space-y-4">
                <div>
                    <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Amount</label>
                    <input type="number" id="withdrawAmount" required 
                           class="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                           placeholder="Enter amount">
                </div>
                <div class="flex space-x-3">
                    <button type="button" onclick="dashboard.closeModal('withdrawModal')" 
                            class="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                        Cancel
                    </button>
                    <button type="submit" 
                            class="flex-1 px-4 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors">
                        Withdraw
                    </button>
                </div>
            </form>
        `);
        
        document.getElementById('withdrawForm').addEventListener('submit', (e) => this.handleWithdraw(e));
        document.getElementById('withdrawModal').classList.remove('hidden');
    }

    async handleWithdraw(e) {
        e.preventDefault();
        
        const amount = parseFloat(document.getElementById('withdrawAmount').value);

        if (!amount || amount <= 0) {
            this.showMessage('Please enter a valid amount', 'error');
            return;
        }

        try {
            const response = await fetch('/api/withdraw', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    amount: amount
                }),
            });

            const data = await response.json();

            if (data.success) {
                this.showMessage('Withdrawal successful!', 'success');
                this.closeModal('withdrawModal');
                // Refresh balance and transactions
                await this.loadBalance();
                await this.loadRecentTransactions();
            } else {
                this.showMessage('Withdrawal failed: ' + data.error, 'error');
            }
        } catch (error) {
            this.showMessage('Withdrawal failed: ' + error.message, 'error');
        }
    }

    openAirtimeModal() {
        this.createModal('airtimeModal', 'Buy Airtime', `
            <form id="airtimeForm" class="space-y-4">
                <div>
                    <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Phone Number</label>
                    <input type="tel" id="airtimePhone" required 
                           class="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                           placeholder="+234 800 000 0000">
                </div>
                <div>
                    <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Amount</label>
                    <input type="number" id="airtimeAmount" required 
                           class="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                           placeholder="Enter amount">
                </div>
                <div class="flex space-x-3">
                    <button type="button" onclick="dashboard.closeModal('airtimeModal')" 
                            class="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                        Cancel
                    </button>
                    <button type="submit" 
                            class="flex-1 px-4 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors">
                        Buy Airtime
                    </button>
                </div>
            </form>
        `);
        
        document.getElementById('airtimeForm').addEventListener('submit', (e) => this.handleAirtime(e));
        document.getElementById('airtimeModal').classList.remove('hidden');
    }

    async handleAirtime(e) {
        e.preventDefault();
        
        const amount = parseFloat(document.getElementById('airtimeAmount').value);
        const phoneNumber = document.getElementById('airtimePhone').value;

        if (!amount || amount <= 0) {
            this.showMessage('Please enter a valid amount', 'error');
            return;
        }

        if (!phoneNumber) {
            this.showMessage('Please enter a phone number', 'error');
            return;
        }

        try {
            const response = await fetch('/api/buy-airtime', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    amount: amount,
                    phoneNumber: phoneNumber
                }),
            });

            const data = await response.json();

            if (data.success) {
                this.showMessage('Airtime purchase successful!', 'success');
                this.closeModal('airtimeModal');
                // Refresh balance and transactions
                await this.loadBalance();
                await this.loadRecentTransactions();
            } else {
                this.showMessage('Airtime purchase failed: ' + data.error, 'error');
            }
        } catch (error) {
            this.showMessage('Airtime purchase failed: ' + error.message, 'error');
        }
    }

    // Forex Tab
    async loadForexTab() {
        const container = document.getElementById('forex-tab');
        if (!container) return;

        container.innerHTML = `
            <div class="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-lg mb-6">
                <h2 class="text-2xl font-bold text-gray-800 dark:text-white mb-4">Currency Exchange</h2>
                
                <!-- From Currency -->
                <div class="mb-4">
                    <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">You Pay</label>
                    <div class="flex space-x-3">
                        <select id="fromCurrency" class="flex-1 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-gray-900 dark:text-white">
                            <option value="NGN">NGN - Nigerian Naira</option>
                        </select>
                        <input type="number" id="fromAmount" placeholder="0.00" 
                               class="flex-1 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-gray-900 dark:text-white text-right"
                               value="1000">
                    </div>
                </div>

                <!-- Swap Button -->
                <div class="flex justify-center mb-4">
                    <button id="swapCurrencies" class="p-2 rounded-full bg-primary-100 dark:bg-primary-900 text-primary-600 dark:text-primary-400 hover:bg-primary-200 dark:hover:bg-primary-800">
                        <i data-feather="refresh-cw" class="w-4 h-4"></i>
                    </button>
                </div>

                <!-- To Currency -->
                <div class="mb-4">
                    <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">You Get</label>
                    <div class="flex space-x-3">
                        <select id="toCurrency" class="flex-1 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-gray-900 dark:text-white">
                            <option value="USD">USD - US Dollar</option>
                            <option value="EUR">EUR - Euro</option>
                            <option value="GBP">GBP - British Pound</option>
                            <option value="CAD">CAD - Canadian Dollar</option>
                            <option value="AUD">AUD - Australian Dollar</option>
                            <option value="GHS">GHS - Ghana Cedi</option>
                            <option value="KES">KES - Kenyan Shilling</option>
                        </select>
                        <input type="number" id="toAmount" placeholder="0.00" 
                               class="flex-1 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-gray-900 dark:text-white text-right"
                               readonly>
                    </div>
                </div>

                <!-- Exchange Details -->
                <div id="exchangeDetails" class="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 mb-4 hidden">
                    <div class="flex justify-between text-sm mb-2">
                        <span class="text-gray-600 dark:text-gray-400">Exchange Rate:</span>
                        <span id="exchangeRate" class="font-medium"></span>
                    </div>
                    <div class="flex justify-between text-sm mb-2">
                        <span class="text-gray-600 dark:text-gray-400">Service Fee:</span>
                        <span id="serviceFee" class="font-medium text-red-600">₦100</span>
                    </div>
                    <div class="flex justify-between text-sm font-semibold">
                        <span class="text-gray-800 dark:text-white">Total Debit:</span>
                        <span id="totalDebit" class="text-red-600"></span>
                    </div>
                </div>

                <!-- Buy Button -->
                <button id="buyForex" class="w-full bg-primary-600 hover:bg-primary-700 text-white font-semibold py-3 px-4 rounded-lg transition-colors">
                    Buy Foreign Currency
                </button>
            </div>

            <!-- Forex Rates -->
            <div class="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-lg">
                <h3 class="text-lg font-semibold text-gray-800 dark:text-white mb-4">Current Exchange Rates</h3>
                <div id="forexRates" class="space-y-3">
                    <!-- Rates will be loaded here -->
                </div>
            </div>
        `;

        await this.initForex();
    }

    async initForex() {
        await this.loadForexRates();
        await this.calculateConversion();
        this.setupForexEventListeners();
        feather.replace();
    }

    async loadForexRates() {
        try {
            const response = await fetch('/api/forex/rates');
            this.forexRates = await response.json();
            this.displayForexRates();
        } catch (error) {
            console.error('Error loading forex rates:', error);
            this.showMessage('Failed to load exchange rates', 'error');
        }
    }

    displayForexRates() {
        const container = document.getElementById('forexRates');
        if (!container) return;

        const popularCurrencies = ['USD', 'EUR', 'GBP', 'CAD', 'GHS', 'KES'];
        
        container.innerHTML = popularCurrencies.map(currency => {
            const rate = this.forexRates[currency];
            if (!rate) return '';
            
            return `
                <div class="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                    <div>
                        <div class="font-medium text-gray-800 dark:text-white">${currency}</div>
                        <div class="text-sm text-gray-600 dark:text-gray-400">${rate.name}</div>
                    </div>
                    <div class="text-right">
                        <div class="font-semibold text-gray-800 dark:text-white">₦${rate.rate.toLocaleString()}</div>
                        <div class="text-sm text-gray-600 dark:text-gray-400">per ${currency}</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    async calculateConversion() {
        const fromAmount = parseFloat(document.getElementById('fromAmount').value) || 0;
        const toCurrency = document.getElementById('toCurrency').value;

        if (fromAmount <= 0 || !this.forexRates[toCurrency]) return;

        try {
            const response = await fetch('/api/forex/convert', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fromCurrency: 'NGN',
                    toCurrency: toCurrency,
                    amount: fromAmount
                })
            });

            if (!response.ok) {
                throw new Error('Conversion failed');
            }

            this.currentConversion = await response.json();
            this.updateConversionDisplay();
        } catch (error) {
            console.error('Error calculating conversion:', error);
            this.showMessage('Failed to calculate conversion', 'error');
        }
    }

    updateConversionDisplay() {
        if (!this.currentConversion) return;

        const toAmountInput = document.getElementById('toAmount');
        const exchangeDetails = document.getElementById('exchangeDetails');
        const exchangeRate = document.getElementById('exchangeRate');
        const totalDebit = document.getElementById('totalDebit');

        if (toAmountInput && exchangeRate && totalDebit) {
            toAmountInput.value = this.currentConversion.toAmount.toFixed(2);
            exchangeRate.textContent = `₦${this.currentConversion.exchangeRate} = 1 ${this.currentConversion.toCurrency}`;
            totalDebit.textContent = `₦${this.currentConversion.totalDebit.toLocaleString()}`;
            exchangeDetails.classList.remove('hidden');
        }
    }

    async buyForex() {
        if (!this.currentConversion) {
            this.showMessage('Please calculate conversion first', 'error');
            return;
        }

        if (!confirm(`Confirm purchase of ${this.currentConversion.toAmount.toFixed(2)} ${this.currentConversion.toCurrency} for ₦${this.currentConversion.totalDebit.toLocaleString()}?`)) {
            return;
        }

        try {
            const response = await fetch('/api/forex/buy', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fromCurrency: 'NGN',
                    toCurrency: this.currentConversion.toCurrency,
                    amount: this.currentConversion.fromAmount
                })
            });

            const result = await response.json();

            if (result.success) {
                this.showMessage('Forex purchase successful!', 'success');
                // Refresh balance and switch to dashboard
                await this.loadBalance();
                this.switchTab('dashboard');
            } else {
                this.showMessage('Forex purchase failed: ' + result.error, 'error');
            }
        } catch (error) {
            this.showMessage('Forex purchase failed: ' + error.message, 'error');
        }
    }

    setupForexEventListeners() {
        const fromAmount = document.getElementById('fromAmount');
        const toCurrency = document.getElementById('toCurrency');
        const buyForexBtn = document.getElementById('buyForex');
        const swapBtn = document.getElementById('swapCurrencies');

        if (fromAmount) {
            fromAmount.addEventListener('input', () => this.calculateConversion());
        }
        if (toCurrency) {
            toCurrency.addEventListener('change', () => this.calculateConversion());
        }
        if (buyForexBtn) {
            buyForexBtn.addEventListener('click', () => this.buyForex());
        }
        if (swapBtn) {
            swapBtn.addEventListener('click', () => {
                this.showMessage('You can only convert from NGN to other currencies.', 'info');
            });
        }
    }

    // School Payments Tab
    async loadSchoolTab() {
        const container = document.getElementById('school-tab');
        if (!container) return;

        container.innerHTML = `
            <div class="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-lg mb-6">
                <h2 class="text-2xl font-bold text-gray-800 dark:text-white mb-4">Pay School Fees</h2>
                
                <!-- School Selection -->
                <div class="mb-4">
                    <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Select School</label>
                    <select id="schoolCode" class="w-full bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-gray-900 dark:text-white">
                        <option value="">Choose a school...</option>
                        <option value="UNILAG">University of Lagos (UNILAG) - ₦250,000</option>
                        <option value="UNIBEN">University of Benin (UNIBEN) - ₦180,000</option>
                        <option value="OAU">Obafemi Awolowo University (OAU) - ₦150,000</option>
                        <option value="UNN">University of Nigeria (UNN) - ₦120,000</option>
                        <option value="UI">University of Ibadan (UI) - ₦200,000</option>
                        <option value="FUTA">FUT Akure (FUTA) - ₦170,000</option>
                        <option value="CU">Covenant University (CU) - ₦500,000</option>
                        <option value="BABCOCK">Babcock University - ₦450,000</option>
                    </select>
                </div>

                <!-- Student ID -->
                <div class="mb-4">
                    <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Student ID</label>
                    <input type="text" id="studentId" placeholder="Enter student ID" 
                           class="w-full bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-gray-900 dark:text-white">
                </div>

                <!-- Student Name -->
                <div class="mb-4">
                    <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Student Name</label>
                    <input type="text" id="studentName" placeholder="Enter student full name" 
                           class="w-full bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-gray-900 dark:text-white">
                </div>

                <!-- Amount -->
                <div class="mb-4">
                    <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Amount</label>
                    <input type="number" id="amount" placeholder="0.00" 
                           class="w-full bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-gray-900 dark:text-white"
                           readonly>
                </div>

                <!-- Pay Button -->
                <button id="payFees" class="w-full bg-primary-600 hover:bg-primary-700 text-white font-semibold py-3 px-4 rounded-lg transition-colors">
                    Pay School Fees
                </button>
            </div>

            <!-- School Information -->
            <div class="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-lg">
                <h3 class="text-lg font-semibold text-gray-800 dark:text-white mb-4">Supported Schools</h3>
                <div id="schoolsList" class="space-y-3">
                    <!-- Schools will be loaded here -->
                </div>
            </div>
        `;

        await this.initSchoolPayments();
    }

    async initSchoolPayments() {
        await this.loadSchools();
        this.setupSchoolEventListeners();
        feather.replace();
    }

    async loadSchools() {
        try {
            const response = await fetch('/api/schools');
            this.schools = await response.json();
            this.displaySchools();
        } catch (error) {
            console.error('Error loading schools:', error);
            this.showMessage('Failed to load schools list', 'error');
        }
    }

    displaySchools() {
        const container = document.getElementById('schoolsList');
        if (!container) return;

        container.innerHTML = Object.entries(this.schools).map(([code, school]) => `
            <div class="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                <div>
                    <div class="font-medium text-gray-800 dark:text-white">${school.name}</div>
                    <div class="text-sm text-gray-600 dark:text-gray-400">Code: ${code}</div>
                </div>
                <div class="text-right">
                    <div class="font-semibold text-gray-800 dark:text-white">₦${school.fee.toLocaleString()}</div>
                    <div class="text-sm text-gray-600 dark:text-gray-400">Tuition Fee</div>
                </div>
            </div>
        `).join('');
    }

    updateAmount() {
        const schoolCode = document.getElementById('schoolCode').value;
        const amountInput = document.getElementById('amount');
        
        if (this.schools[schoolCode] && amountInput) {
            amountInput.value = this.schools[schoolCode].fee;
        } else if (amountInput) {
            amountInput.value = '';
        }
    }

    async paySchoolFees() {
        const schoolCode = document.getElementById('schoolCode').value;
        const studentId = document.getElementById('studentId').value;
        const studentName = document.getElementById('studentName').value;
        const amount = parseFloat(document.getElementById('amount').value);

        if (!schoolCode) {
            this.showMessage('Please select a school', 'error');
            return;
        }

        if (!studentId || !studentName) {
            this.showMessage('Please enter student ID and name', 'error');
            return;
        }

        if (!amount || amount <= 0) {
            this.showMessage('Please enter a valid amount', 'error');
            return;
        }

        if (!confirm(`Confirm payment of ₦${amount.toLocaleString()} for ${this.schools[schoolCode].name} - ${studentName}?`)) {
            return;
        }

        try {
            const response = await fetch('/api/school/pay', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    schoolCode: schoolCode,
                    studentId: studentId,
                    studentName: studentName,
                    amount: amount
                })
            });

            const result = await response.json();

            if (result.success) {
                this.showMessage('School fees payment successful!', 'success');
                // Clear form
                document.getElementById('schoolCode').value = '';
                document.getElementById('studentId').value = '';
                document.getElementById('studentName').value = '';
                document.getElementById('amount').value = '';
                
                // Refresh balance and switch to dashboard
                await this.loadBalance();
                this.switchTab('dashboard');
            } else {
                this.showMessage('Payment failed: ' + result.error, 'error');
            }
        } catch (error) {
            this.showMessage('Payment failed: ' + error.message, 'error');
        }
    }

    setupSchoolEventListeners() {
        const schoolCode = document.getElementById('schoolCode');
        const payFeesBtn = document.getElementById('payFees');

        if (schoolCode) {
            schoolCode.addEventListener('change', () => this.updateAmount());
        }
        if (payFeesBtn) {
            payFeesBtn.addEventListener('click', () => this.paySchoolFees());
        }
    }

    // Transactions Tab
    async loadTransactionsTab() {
        const container = document.getElementById('transactions-tab');
        if (!container) return;

        container.innerHTML = `
            <div class="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-lg">
                <h2 class="text-2xl font-bold text-gray-800 dark:text-white mb-4">Transaction History</h2>
                <div id="allTransactions" class="space-y-3">
                    <!-- All transactions will be loaded here -->
                </div>
            </div>
        `;

        await this.loadAllTransactions();
    }

    async loadAllTransactions() {
        try {
            const response = await fetch('/api/transactions');
            const transactions = await response.json();
            
            const container = document.getElementById('allTransactions');
            if (!container) return;
            
            if (transactions.length === 0) {
                container.innerHTML = `
                    <div class="text-center py-12 text-gray-500 dark:text-gray-400">
                        <i data-feather="file-text" class="w-16 h-16 mx-auto mb-4 opacity-50"></i>
                        <p class="text-lg">No transactions yet</p>
                        <p class="text-sm mt-2">Your transactions will appear here</p>
                    </div>
                `;
                feather.replace();
                return;
            }
            
            container.innerHTML = transactions.map(transaction => `
                <div class="transaction-item bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm flex items-center border border-gray-100 dark:border-gray-700">
                    <div class="w-12 h-12 rounded-full ${
                        transaction.amount > 0 ? 'bg-green-100 dark:bg-green-900' : 'bg-red-100 dark:bg-red-900'
                    } flex items-center justify-center mr-4">
                        <i data-feather="${
                            this.getTransactionIcon(transaction.type)
                        }" class="${transaction.amount > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}"></i>
                    </div>
                    <div class="flex-1">
                        <h3 class="font-medium text-gray-800 dark:text-white">${transaction.description}</h3>
                        <p class="text-sm text-gray-500 dark:text-gray-400">
                            ${new Date(transaction.created_at).toLocaleString()}
                        </p>
                        <p class="text-xs text-gray-400 dark:text-gray-500 mt-1">
                            Type: ${transaction.type} | Status: ${transaction.status}
                        </p>
                    </div>
                    <div class="text-right">
                        <p class="font-medium ${
                            transaction.amount > 0 ? 'text-green-600' : 'text-red-600'
                        }">${transaction.amount > 0 ? '+' : ''}₦${Math.abs(transaction.amount).toLocaleString()}</p>
                        <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            ${transaction.currency || 'NGN'}
                        </p>
                    </div>
                </div>
            `).join('');
            
            feather.replace();
        } catch (error) {
            console.error('Error loading transactions:', error);
            const container = document.getElementById('allTransactions');
            if (container) {
                container.innerHTML = `
                    <div class="text-center py-8 text-red-500">
                        <i data-feather="alert-triangle" class="w-12 h-12 mx-auto mb-2"></i>
                        <p>Failed to load transactions</p>
                    </div>
                `;
                feather.replace();
            }
        }
    }

    // Utility Methods
    getTransactionIcon(type) {
        const icons = {
            'transfer': 'arrow-up-right',
            'withdrawal': 'dollar-sign',
            'deposit': 'arrow-down-left',
            'airtime': 'smartphone',
            'forex': 'refresh-cw',
            'school_fees': 'book'
        };
        return icons[type] || 'file-text';
    }

    createModal(id, title, content) {
        // Remove existing modal if it exists
        const existingModal = document.getElementById(id);
        if (existingModal) {
            existingModal.remove();
        }

        const modalHTML = `
            <div id="${id}" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 hidden">
                <div class="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-md">
                    <h3 class="text-xl font-bold text-gray-800 dark:text-white mb-4">${title}</h3>
                    ${content}
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
    }

    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('hidden');
        }
    }

    showMessage(message, type = 'info') {
        // Remove existing message
        const existingMessage = document.getElementById('dashboard-message');
        if (existingMessage) {
            existingMessage.remove();
        }

        const colors = {
            error: 'bg-red-100 border-red-400 text-red-700',
            success: 'bg-green-100 border-green-400 text-green-700',
            info: 'bg-blue-100 border-blue-400 text-blue-700'
        };

        const messageDiv = document.createElement('div');
        messageDiv.id = 'dashboard-message';
        messageDiv.className = `fixed top-4 right-4 p-4 border rounded-lg ${colors[type]} z-50`;
        messageDiv.textContent = message;

        document.body.appendChild(messageDiv);
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.remove();
            }
        }, 5000);
    }

    async handleLogout() {
        try {
            const response = await fetch('/api/logout', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
            });
            
            if (response.ok) {
                window.location.href = '/login';
            }
        } catch (error) {
            console.error('Logout failed:', error);
        }
    }

    toggleTheme() {
        const html = document.documentElement;
        if (html.classList.contains('dark')) {
            html.classList.remove('dark');
            localStorage.setItem('theme', 'light');
        } else {
            html.classList.add('dark');
            localStorage.setItem('theme', 'dark');
        }
        feather.replace();
    }

    loadDashboardContent() {
        // Load initial theme
        const savedTheme = localStorage.getItem('theme') || 'light';
        if (savedTheme === 'dark') {
            document.documentElement.classList.add('dark');
        }
    }
}

// Initialize dashboard when page loads
let dashboard;
document.addEventListener('DOMContentLoaded', () => {
    dashboard = new Dashboard();
});