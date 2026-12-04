import { useState } from 'react';
import { apiClient } from '../api/client';
import { PixelStage } from '../components/PixelStage';
import { sfx } from '../lib/sound';

interface LoginScreenProps {
  onSuccess: () => void;
}

export function LoginScreen({ onSuccess }: LoginScreenProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDemo() {
    sfx.click();
    setLoading(true);
    setError(null);
    try {
      await apiClient.loginDemo();
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 dither-bg">
      <div className="pixel-panel max-w-md w-full p-6 space-y-5 text-center">
        <div>
          <h1 className="font-pixel text-2xl text-[#1F4D2B]">SPINELESS</h1>
          <p className="text-lg text-[#8C7A6B] mt-1">
            A pixel cactus reacting to every meter you scroll.
          </p>
        </div>

        <PixelStage mood="locked_in" timeOfDay="day" owlVisible={false} equippedCosmetic="cowboy_hat" scale={4} />

        <div className="space-y-3 pt-2">
          <button
            type="button"
            onClick={handleDemo}
            disabled={loading}
            className="pixel-btn w-full py-3 bg-[#3E8E41] text-[#FFF8E7]"
            data-testid="demo-login-btn"
          >
            {loading ? 'Loading Desert...' : 'Enter Demo Mode'}
          </button>

          {error && (
            <p className="text-[#FF4F8B] text-base" role="alert">
              {error}
            </p>
          )}

          <p className="text-sm text-[#8C7A6B]">
            Demo mode seeds seven days of screen time, friends, receipts, and cosmetics with zero keys required.
          </p>
        </div>
      </div>
    </div>
  );
}
