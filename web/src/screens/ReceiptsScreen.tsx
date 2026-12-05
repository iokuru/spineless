import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { apiClient } from '../api/client';
import { sfx } from '../lib/sound';

export function ReceiptsScreen() {
  const qc = useQueryClient();
  const receiptsQuery = useQuery({
    queryKey: ['receipts'],
    queryFn: () => apiClient.listReceipts()
  });

  const generateMutation = useMutation({
    mutationFn: () => apiClient.generateReceipt(),
    onSuccess: () => {
      sfx.unlock();
      void qc.invalidateQueries({ queryKey: ['receipts'] });
      void qc.invalidateQueries({ queryKey: ['museum'] });
    }
  });

  const receipts = receiptsQuery.data?.receipts ?? [];

  return (
    <div className="space-y-4">
      <div className="pixel-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-pixel text-base text-[#F4C430]">Weekly Receipts</h2>
          <p className="text-base text-[#F2D7A0]">
            Thermal audit of your weekly screen time waste.
          </p>
        </div>
        <button
          type="button"
          onClick={() => generateMutation.mutate()}
          disabled={generateMutation.isPending}
          className="pixel-btn px-4 py-2 bg-[#C8603A] text-[#FFF8E7]"
          data-testid="print-receipt-btn"
        >
          {generateMutation.isPending ? 'Printing...' : 'Print Receipt'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        {receipts.map((rec) => (
          <motion.div
            key={rec.id}
            initial={{ y: -16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.25 }}
            className="max-w-sm w-full mx-auto"
            data-testid="thermal-receipt"
          >
            <div className="receipt-edge-top" />
            <div className="receipt-paper px-5 py-4 space-y-3 text-[#161616]">
              <div className="text-center border-b-2 border-dashed border-[#161616] pb-2">
                <div className="font-pixel text-sm">SPINELESS THERMAL AUDIT</div>
                <div className="text-sm text-[#8C7A6B]">
                  {rec.weekStart} to {rec.weekEnd}
                </div>
              </div>

              <div className="space-y-1 text-lg">
                <div className="flex justify-between">
                  <span>DOOM MINUTES</span>
                  <span>{rec.totalDoomMinutes}m</span>
                </div>
                <div className="flex justify-between">
                  <span>SCROLL METERS</span>
                  <span>{rec.totalScrollMeters.toFixed(1)}M</span>
                </div>
                <div className="flex justify-between">
                  <span>TOP OFFENDER</span>
                  <span>{rec.topOffender}</span>
                </div>
                <div className="flex justify-between">
                  <span>PEAK HOUR</span>
                  <span>{String(rec.peakHour).padStart(2, '0')}:00</span>
                </div>
                <div className="flex justify-between">
                  <span>AURA NET</span>
                  <span>{rec.auraNet >= 0 ? `+${rec.auraNet}` : rec.auraNet}</span>
                </div>
              </div>

              <div className="border-t-2 border-dashed border-[#161616] pt-2 space-y-1 text-base">
                {rec.roastLines.map((line, i) => (
                  <p key={i}>* {line}</p>
                ))}
              </div>

              <div className="border-t-2 border-dashed border-[#161616] pt-2 text-center font-pixel text-xs bg-[#FAF0D4] p-2 border border-[#161616]">
                {rec.verdict}
              </div>
            </div>
            <div className="receipt-edge-bottom" />
          </motion.div>
        ))}
      </div>
    </div>
  );
}
