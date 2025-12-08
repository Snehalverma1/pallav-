
import React, { useState, useEffect } from 'react';
import { getTransactions } from '../services/db';
import { Transaction } from '../types';
import { getCurrentUser } from '../services/authService';

interface PaymentModalProps {
  onClose: () => void;
  onSuccess: (amount: number) => void;
}

// ----------------------------------------------------------------------
// ⚠️ CONFIGURATION REQUIRED ⚠️
// 1. Log in to https://dashboard.razorpay.com/
// 2. Go to Settings > API Keys > Generate Key
// 3. Paste your Key ID below (e.g., rzp_test_...)
// ----------------------------------------------------------------------
const RAZORPAY_KEY_ID = "rzp_test_PLACEHOLDER_KEY"; // REPLACE THIS WITH YOUR REAL RAZORPAY KEY ID

const PLANS = [
  { id: 'starter', credits: 50, price: 5, name: 'Starter', popular: false },
  { id: 'pro', credits: 150, price: 12, name: 'Pro Creator', popular: true },
  { id: 'studio', credits: 500, price: 30, name: 'Studio Max', popular: false },
];

const PaymentModal: React.FC<PaymentModalProps> = ({ onClose, onSuccess }) => {
  const [activeTab, setActiveTab] = useState<'topup' | 'history'>('topup');
  const [selectedPlan, setSelectedPlan] = useState(PLANS[1]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  useEffect(() => {
    if (activeTab === 'history') {
      const user = getCurrentUser();
      if (user) {
        getTransactions(user.id).then(setTransactions);
      }
    }
  }, [activeTab]);

  const handleRazorpayPayment = () => {
    if (RAZORPAY_KEY_ID.includes("PLACEHOLDER")) {
      alert("⚠️ RAZORPAY SETUP REQUIRED\n\nPlease open 'components/PaymentModal.tsx' and paste your Razorpay Key ID in the RAZORPAY_KEY_ID constant.");
      return;
    }

    if (!window.Razorpay) {
      alert("Razorpay SDK failed to load. Please check your internet connection.");
      return;
    }

    const user = getCurrentUser();

    const options = {
      key: RAZORPAY_KEY_ID, 
      amount: selectedPlan.price * 100, // Amount is in smallest currency unit (e.g. cents)
      currency: "USD", // Change to "INR" if using an Indian account without international payments enabled
      name: "GenAvatar Studio",
      description: `Purchase ${selectedPlan.credits} Credits`,
      image: "https://cdn-icons-png.flaticon.com/512/4712/4712035.png",
      handler: function (response: any) {
        // Success Callback
        // In a real production app, you MUST verify the payment signature on your backend 
        // using response.razorpay_payment_id, response.razorpay_order_id, and response.razorpay_signature
        // For this client-side demo, we trust the callback.
        console.log("Payment successful", response);
        onSuccess(selectedPlan.credits);
      },
      prefill: {
        name: user?.username || "GenAvatar User",
        email: "user@example.com", 
        contact: "9999999999"
      },
      theme: {
        color: "#6366f1" // Matches app primary color
      }
    };

    const rzp1 = new window.Razorpay(options);
    
    rzp1.on('payment.failed', function (response: any){
        alert(`Payment Failed: ${response.error.description}`);
    });

    rzp1.open();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/80 backdrop-blur-sm" 
        onClick={onClose}
      ></div>

      <div className="relative w-full max-w-2xl bg-gray-900 border border-gray-700 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        
        {/* Header with Tabs */}
        <div className="bg-gray-950 border-b border-gray-800">
          <div className="p-6 pb-0 flex justify-between items-start">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-400">
                  <i className="fa-solid fa-wallet"></i>
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">Wallet & Credits</h2>
                <p className="text-xs text-gray-400">Manage your balance</p>
              </div>
            </div>
            <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors">
              <i className="fa-solid fa-xmark text-xl"></i>
            </button>
          </div>
          
          <div className="flex px-6 gap-6">
            <button 
              onClick={() => setActiveTab('topup')}
              className={`pb-4 text-sm font-medium border-b-2 transition-colors ${activeTab === 'topup' ? 'border-primary-500 text-white' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
            >
              Top Up
            </button>
            <button 
              onClick={() => setActiveTab('history')}
              className={`pb-4 text-sm font-medium border-b-2 transition-colors ${activeTab === 'history' ? 'border-primary-500 text-white' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
            >
              Transaction History
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-8 overflow-y-auto min-h-[400px]">
          
          {activeTab === 'history' ? (
             <div className="space-y-4">
               {transactions.length === 0 ? (
                 <div className="text-center py-10 text-gray-500">
                   <i className="fa-solid fa-receipt text-3xl mb-3 opacity-50"></i>
                   <p>No transactions found</p>
                 </div>
               ) : (
                 transactions.map(tx => (
                   <div key={tx.id} className="flex items-center justify-between p-4 bg-gray-800/50 rounded-xl border border-gray-700/50">
                      <div className="flex items-center gap-3">
                         <div className={`w-10 h-10 rounded-full flex items-center justify-center ${tx.type === 'credit' ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                           <i className={`fa-solid ${tx.type === 'credit' ? 'fa-arrow-down' : 'fa-arrow-up'}`}></i>
                         </div>
                         <div>
                           <div className="font-medium text-gray-200">{tx.description}</div>
                           <div className="text-xs text-gray-500">{new Date(tx.timestamp).toLocaleString()}</div>
                         </div>
                      </div>
                      <div className={`font-mono font-bold ${tx.type === 'credit' ? 'text-green-400' : 'text-gray-400'}`}>
                        {tx.type === 'credit' ? '+' : '-'}{tx.amount}
                      </div>
                   </div>
                 ))
               )}
             </div>
          ) : (
            <div className="flex flex-col h-full">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                  {PLANS.map((plan) => (
                    <div 
                      key={plan.name}
                      onClick={() => setSelectedPlan(plan)}
                      className={`relative p-6 rounded-2xl border-2 cursor-pointer transition-all hover:scale-105 ${
                        selectedPlan.name === plan.name 
                          ? 'border-indigo-500 bg-indigo-500/10' 
                          : 'border-gray-800 bg-gray-900 hover:border-gray-600'
                      }`}
                    >
                      {plan.popular && (
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                          Best Value
                        </div>
                      )}
                      <div className="text-center">
                        <h3 className="text-gray-400 font-medium mb-2">{plan.name}</h3>
                        <div className="text-3xl font-bold text-white mb-1">${plan.price}</div>
                        <div className="text-indigo-400 font-bold mb-4">{plan.credits} Credits</div>
                        <p className="text-xs text-gray-500">
                          ${(plan.price / plan.credits).toFixed(2)} / credit
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bg-gray-800/50 p-6 rounded-2xl border border-gray-700 mt-auto">
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h3 className="text-white font-semibold">Selected: {selectedPlan.name}</h3>
                            <p className="text-sm text-gray-400">Secure checkout via Razorpay</p>
                        </div>
                        <div className="text-2xl font-bold text-white">${selectedPlan.price}</div>
                    </div>
                    
                    <button 
                      onClick={handleRazorpayPayment}
                      className="w-full py-4 bg-[#3395FF] hover:bg-[#2884e6] text-white font-bold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 group relative overflow-hidden"
                    >
                      <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                      <span>Pay Securely with</span>
                      {/* Simple Text for Razorpay to avoid external icon dependency if not present */}
                      <span className="font-bold tracking-wide italic">Razorpay</span>
                      <i className="fa-solid fa-shield-halved ml-2 text-sm opacity-80"></i>
                    </button>
                    
                    <div className="mt-4 text-center text-[10px] text-gray-500">
                      <i className="fa-solid fa-lock mr-1"></i> 
                      Payments processed securely by Razorpay.
                    </div>
                </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default PaymentModal;
