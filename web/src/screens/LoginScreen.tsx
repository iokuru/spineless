import { useState, type FormEvent } from 'react';
import { apiClient } from '../api/client';
import { StarterGuideContent } from '../components/GuideModal';
import { PixelStage } from '../components/PixelStage';
import { getSeasonMeta } from '../lib/seasons';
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

  const season = getSeasonMeta('auto');

  return (
    <div className="min-h-screen flex items-center justify-center p-4 dither-bg">
      <div className="pixel-panel max-w-4xl w-full p-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
        <div className="space-y-4 text-center">
          <div className="space-y-1">
            <span className="inline-block font-pixel text-[9px] px-2 py-0.5 bg-[#181A3B] text-[#6EE7F9] border border-[#161616]">
              {season.label.toUpperCase()} EDITION
            </span>
            <h1 className="font-pixel text-2xl text-[#F4C430] pt-1">SPINELESS</h1>
            <p className="text-lg text-[#F2D7A0]">
              A pixel cactus reacting to every meter you scroll.
            </p>
          </div>

          <PixelStage
            mood="locked_in"
            timeOfDay="night"
            owlVisible={false}
            equippedCosmetic="santa_hat"
            scale={4}
          />

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="pixel-subpanel py-1.5 px-1 font-pixel text-[9px] text-[#6BC25F]">
              WEB APP
            </div>
            <div className="pixel-subpanel py-1.5 px-1 font-pixel text-[9px] text-[#6EE7F9]">
              CHROME EXT
            </div>
            <div className="pixel-subpanel py-1.5 px-1 font-pixel text-[9px] text-[#F4C430]">
              ANDROID
            </div>
          </div>

          <div className="space-y-3 pt-1">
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
              className="pixel-btn w-full py-2 bg-[#181A3B] text-[#6EE7F9] text-xs"
            >
              {showLink ? 'Hide Cross-Device Link' : 'Link Phone or Custom Server'}
            </button>

            {showLink && (
              <form
                onSubmit={(e) => void handleClaimCode(e)}
                className="pixel-subpanel p-3 space-y-2 text-left"
              >
                <label className="font-pixel text-[11px] text-[#F4C430] block" htmlFor="login-api-url">
                  API Server URL (optional)
                </label>
                <input
                  id="login-api-url"
                  type="url"
                  value={apiUrl}
                  onChange={(e) => setApiUrl(e.target.value)}
                  placeholder="https://spineless-api.onrender.com"
                  className="pixel-input w-full px-2 py-1 text-base"
                />
                <label className="font-pixel text-[11px] text-[#F4C430] block" htmlFor="login-pair-code">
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
                    className="pixel-input flex-1 px-2 py-1 text-lg uppercase"
                  />
                  <button
                    type="submit"
                    disabled={loading || pairCode.trim().length < 6}
                    className="pixel-btn px-3 py-1 bg-[#3E8E41] text-[#FFF8E7] text-xs"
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
          </div>
        </div>

        <div className="pixel-subpanel p-4 border-[#8C7A6B]">
          <StarterGuideContent />
        </div>
      </div>
    </div>
  );
}
