import { useState, type FormEvent } from 'react';
import { apiClient } from '../api/client';
import { PixelStage } from '../components/PixelStage';
import { sfx } from '../lib/sound';

interface LoginScreenProps {
  onSuccess: () => void;
}

export function LoginScreen({ onSuccess }: LoginScreenProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showLink, setShowLink] = useState(false);
  const [pairCode, setPairCode] = useState('');
  const [apiUrl, setApiUrl] = useState(apiClient.getApiBaseUrl());

  async function handleDemo() {
    sfx.click();
    setLoading(true);
    setError(null);
    try {
      apiClient.setApiBaseUrl(apiUrl);
      await apiClient.loginDemo();
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleClaimCode(e: FormEvent) {
    e.preventDefault();
    if (!pairCode.trim()) return;
    sfx.click();
    setLoading(true);
    setError(null);
    try {
      apiClient.setApiBaseUrl(apiUrl);
      await apiClient.claimPairCode(pairCode.trim());
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid pairing code');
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

        <PixelStage
          mood="locked_in"
          timeOfDay="day"
          owlVisible={false}
          equippedCosmetic="santa_hat"
          scale={4}
        />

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

          <button
            type="button"
            onClick={() => {
              sfx.click();
              setShowLink((v) => !v);
            }}
            className="pixel-btn w-full py-2 bg-[#FAF0D4] text-[#161616] text-xs"
          >
            {showLink ? 'Hide Cross-Device Link' : 'Link Phone or Custom Server'}
          </button>

          {showLink && (
            <form
              onSubmit={(e) => void handleClaimCode(e)}
              className="border-2 border-[#161616] bg-[#FAF0D4] p-3 space-y-2 text-left"
            >
              <label className="font-pixel text-[11px] block" htmlFor="login-api-url">
                API Server URL (optional)
              </label>
              <input
                id="login-api-url"
                type="url"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                placeholder="https://spineless-api.onrender.com"
                className="w-full border-2 border-[#161616] bg-[#FFF8E7] px-2 py-1 text-base"
              />
              <label className="font-pixel text-[11px] block" htmlFor="login-pair-code">
                6-Character Pairing Code
              </label>
              <div className="flex gap-2">
                <input
                  id="login-pair-code"
                  type="text"
                  maxLength={6}
                  value={pairCode}
                  onChange={(e) => setPairCode(e.target.value.toUpperCase())}
                  placeholder="K7M9P2"
                  className="flex-1 border-2 border-[#161616] bg-[#FFF8E7] px-2 py-1 text-lg uppercase"
                />
                <button
                  type="submit"
                  disabled={loading || pairCode.trim().length < 6}
                  className="pixel-btn px-3 py-1 bg-[#2B2D5E] text-[#6EE7F9] text-xs"
                >
                  Link
                </button>
              </div>
            </form>
          )}

          {error && (
            <p className="text-[#FF4F8B] text-base" role="alert">
              {error}
            </p>
          )}

          <p className="text-sm text-[#8C7A6B]">
            Demo mode works offline in your browser or syncs across Web, Chrome Extension, and Android when linked to your API.
          </p>
        </div>
      </div>
    </div>
  );
}
