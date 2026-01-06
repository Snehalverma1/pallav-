
import React, { useState } from 'react';
import { User } from '../types';
import { login, register } from '../services/authService';

interface AuthScreenProps {
  onSuccess: (user: User) => void;
}

const AuthScreen: React.FC<AuthScreenProps> = ({ onSuccess }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (!email || !password || (!isLogin && !username)) {
      setError("Please fill in all fields");
      setLoading(false);
      return;
    }

    try {
      let user;
      if (isLogin) {
        user = await login(email, password);
      } else {
        user = await register(email, password, username);
      }
      onSuccess(user);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 bg-gray-950 text-white relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none opacity-20">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] bg-primary-600 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-[10%] right-[10%] w-[40%] h-[40%] bg-indigo-600 blur-[100px] rounded-full"></div>
      </div>

      <div className="max-w-md w-full glass-panel p-8 rounded-3xl shadow-2xl relative z-10 border border-white/10">
        <div className="text-center mb-8">
           <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-600 to-purple-600 flex items-center justify-center shadow-lg mx-auto mb-4">
              <i className="fa-solid fa-user-astronaut text-3xl text-white"></i>
           </div>
           <h1 className="text-3xl font-bold tracking-tight mb-2">
             {isLogin ? 'Welcome Back' : 'Create Account'}
           </h1>
           <p className="text-gray-400">
             {isLogin ? 'Sync your avatars across devices.' : 'Start your creative journey today.'}
           </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-300 px-4 py-3 rounded-xl mb-6 text-sm text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {!isLogin && (
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-2 uppercase tracking-wider">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-gray-900 border border-gray-700 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-primary-500"
                placeholder="CreativeDirector"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-gray-400 mb-2 uppercase tracking-wider">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-gray-900 border border-gray-700 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-primary-500"
              placeholder="name@company.com"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-400 mb-2 uppercase tracking-wider">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-gray-900 border border-gray-700 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-primary-500"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-6 bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-500 hover:to-indigo-500 rounded-xl font-bold transition-all shadow-lg text-white mt-4 disabled:opacity-50"
          >
            {loading ? <i className="fa-solid fa-spinner fa-spin mr-2"></i> : null}
            {isLogin ? 'Sign In' : 'Sign Up'}
          </button>
        </form>

        <div className="mt-8 text-center space-y-4">
          <p className="text-gray-400 text-sm">
            {isLogin ? "New to GenAvatar?" : "Already a creator?"}
            <button
              onClick={() => { setIsLogin(!isLogin); setError(null); }}
              className="ml-2 text-primary-400 hover:text-primary-300 font-medium underline"
            >
              {isLogin ? 'Create account' : 'Log in instead'}
            </button>
          </p>
          
          {!isLogin && (
            <div className="pt-4 border-t border-gray-800">
               <p className="text-[10px] text-gray-500 italic">
                 <i className="fa-solid fa-lightbulb mr-1 text-primary-500"></i>
                 Tip: Use an email with "admin" (e.g. admin@test.com) to access Actor upload features.
               </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AuthScreen;
