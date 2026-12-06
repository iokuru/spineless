export function StarterGuideContent() {
  return (
    <div className="space-y-3 text-left">
      <div>
        <h2 className="font-pixel text-sm text-[#F4C430]">HOW TO USE SPINELESS</h2>
        <p className="text-base text-[#F2D7A0]">
          Quick start guide for your pixel doomscroll companion.
        </p>
      </div>

      <div className="pixel-subpanel p-3 space-y-1 border-[#6BC25F]">
        <div className="font-pixel text-[11px] text-[#6BC25F]">1. PICK APPS AND BUDGET</div>
        <p className="text-base text-[#FAF0D4]">
          Choose which feeds count (Instagram, YouTube, Reddit, Discord) and set a daily limit. Only minutes and scroll meters are logged; page content stays private.
        </p>
      </div>

      <div className="pixel-subpanel p-3 space-y-1 border-[#F4C430]">
        <div className="font-pixel text-[11px] text-[#F4C430]">2. WATCH MOOD AND AURA</div>
        <p className="text-base text-[#FAF0D4]">
          Stay under budget to stay Locked In. Going over budget drops your Aura Bar, melts your cactus from Mid to Cooked, and summons the night owl after 2 AM.
        </p>
      </div>

      <div className="pixel-subpanel p-3 space-y-1 border-[#6EE7F9]">
        <div className="font-pixel text-[11px] text-[#6EE7F9]">3. CHAT, MUSEUM AND SYNC</div>
        <p className="text-base text-[#FAF0D4]">
          Roast your habits in Chat, inspect Weekly Receipts, walk the 2D Museum with WASD, and pair your Chrome Extension or Android app via a code in Settings.
        </p>
      </div>
    </div>
  );
}

export function GuideModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#161616]/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="How to use Spineless"
    >
      <div className="pixel-panel max-w-lg w-full p-5 space-y-4">
        <StarterGuideContent />
        <button
          type="button"
          onClick={onClose}
          className="pixel-btn w-full py-2.5 bg-[#3E8E41] text-[#FFF8E7]"
        >
          Got It
        </button>
      </div>
    </div>
  );
}
