"use client";

import { useState, useCallback } from "react";
import {
  registerNft,
  transferNft,
  updateRoyalty,
  recordSale,
  getNft,
  getRoyalty,
  calcRoyalty,
  isRegistered,
  totalRegistered,
  CONTRACT_ADDRESS,
} from "@/hooks/contract";
import { AnimatedCard } from "@/components/ui/animated-card";
import { Spotlight } from "@/components/ui/spotlight";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// ── Icons ────────────────────────────────────────────────────────────────────

function SpinnerIcon() {
  return (
    <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
}

function NftIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  );
}

function DollarIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="1" x2="12" y2="23" />
      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function SwapIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="17 1 21 5 17 9" />
      <path d="M3 11V9a4 4 0 0 1 4-4h14" />
      <polyline points="7 23 3 19 7 15" />
      <path d="M21 13v2a4 4 0 0 1-4 4H3" />
    </svg>
  );
}

// ── Input ─────────────────────────────────────────────────────────────────────

function Input({
  label,
  hint,
  ...props
}: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="space-y-2">
      <label className="block text-[11px] font-medium uppercase tracking-wider text-white/30">
        {label}
      </label>
      <div className="group rounded-xl border border-white/[0.06] bg-white/[0.02] p-px transition-all focus-within:border-[#7c6cf0]/30 focus-within:shadow-[0_0_20px_rgba(124,108,240,0.08)]">
        <input
          {...props}
          className="w-full rounded-[11px] bg-transparent px-4 py-3 font-mono text-sm text-white/90 placeholder:text-white/15 outline-none"
        />
      </div>
      {hint && <p className="text-[10px] text-white/20">{hint}</p>}
    </div>
  );
}

// ── Select ───────────────────────────────────────────────────────────────────

function Select({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { label: string; value: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <label className="block text-[11px] font-medium uppercase tracking-wider text-white/30">
        {label}
      </label>
      <div className="grid grid-cols-2 gap-2">
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              onClick={() => onChange(opt.value)}
              className={cn(
                "rounded-lg border px-3 py-2 text-xs font-medium transition-all active:scale-95",
                active
                  ? "border-[#7c6cf0]/40 bg-[#7c6cf0]/15 text-[#7c6cf0]"
                  : "border-white/[0.06] bg-white/[0.02] text-white/40 hover:text-white/60 hover:border-white/[0.1]"
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Method Signature ─────────────────────────────────────────────────────────

function MethodSignature({
  name,
  params,
  color,
}: {
  name: string;
  params: string;
  color: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-white/[0.04] bg-white/[0.02] px-4 py-3 font-mono text-sm">
      <span style={{ color }} className="font-semibold">fn</span>
      <span className="text-white/70">{name}</span>
      <span className="text-white/20 text-xs">{params}</span>
    </div>
  );
}

// ── Royalty Badge ────────────────────────────────────────────────────────────

function RoyaltyBadge({ bps }: { bps: number }) {
  const pct = (bps / 100).toFixed(1);
  const variant = bps === 0 ? "warning" : bps >= 5000 ? "success" : "info";
  return (
    <Badge variant={variant}>
      <span className={cn("h-1.5 w-1.5 rounded-full",
        bps === 0 ? "bg-[#fbbf24]" : bps >= 5000 ? "bg-[#34d399]" : "bg-[#4fc3f7]"
      )} />
      {pct}% royalty
    </Badge>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

type Tab = "register" | "lookup" | "transfer" | "sale";

interface ContractUIProps {
  walletAddress: string | null;
  onConnect: () => void;
  isConnecting: boolean;
}

export default function ContractUI({ walletAddress, onConnect, isConnecting }: ContractUIProps) {
  const [activeTab, setActiveTab] = useState<Tab>("register");
  const [error, setError] = useState<string | null>(null);
  const [txStatus, setTxStatus] = useState<string | null>(null);

  // Register tab
  const [regNftId, setRegNftId] = useState("");
  const [regCreator, setRegCreator] = useState("");
  const [regBps, setRegBps] = useState("2500");
  const [regUri, setRegUri] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);

  // Lookup tab
  const [lookupNftId, setLookupNftId] = useState("");
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [nftData, setNftData] = useState<any>(null);
  const [royaltyCalc, setRoyaltyCalc] = useState<bigint | null>(null);

  // Transfer tab
  const [xNftId, setXNftId] = useState("");
  const [xTo, setXTo] = useState("");
  const [isTransferring, setIsTransferring] = useState(false);

  // Sale tab
  const [sNftId, setSNftId] = useState("");
  const [sBuyer, setSBuyer] = useState("");
  const [sToken, setSToken] = useState("");
  const [sAmount, setSAmount] = useState("");
  const [isSelling, setIsSelling] = useState(false);

  const truncate = (addr: string) => addr.length > 12 ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : addr;

  const royaltyPresetOptions = [
    { label: "5%", value: "500" },
    { label: "10%", value: "1000" },
    { label: "25%", value: "2500" },
    { label: "50%", value: "5000" },
  ];

  // ── Register NFT ─────────────────────────────────────────────────────────
  const handleRegister = useCallback(async () => {
    if (!walletAddress) return setError("Connect wallet first");
    if (!regNftId.trim()) return setError("Enter an NFT ID");
    if (!regCreator.trim()) return setError("Enter a creator address");
    const bps = parseInt(regBps);
    if (isNaN(bps) || bps < 0 || bps > 10000) return setError("Royalty must be 0–10000 bps");
    setError(null);
    setIsRegistering(true);
    setTxStatus("Awaiting signature...");
    try {
      await registerNft(
        walletAddress,
        regNftId.trim(),
        regCreator.trim(),
        bps,
        regUri.trim() || "ipfs://unset"
      );
      setTxStatus("NFT registered on-chain!");
      setRegNftId(""); setRegCreator(""); setRegBps("2500"); setRegUri("");
      setTimeout(() => setTxStatus(null), 5000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Transaction failed");
      setTxStatus(null);
    } finally {
      setIsRegistering(false);
    }
  }, [walletAddress, regNftId, regCreator, regBps, regUri]);

  // ── Lookup NFT ────────────────────────────────────────────────────────────
  const handleLookup = useCallback(async () => {
    if (!lookupNftId.trim()) return setError("Enter an NFT ID");
    setError(null);
    setIsLookingUp(true);
    setNftData(null);
    setRoyaltyCalc(null);
    try {
      const result = await getNft(lookupNftId.trim(), walletAddress || undefined);
      if (result) {
        setNftData(result);
      } else {
        setError("NFT not found on chain");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Query failed");
    } finally {
      setIsLookingUp(false);
    }
  }, [lookupNftId, walletAddress]);

  const handleCalcRoyalty = useCallback(async () => {
    if (!lookupNftId.trim() || !sAmount) return;
    try {
      const amt = BigInt(Math.floor(parseFloat(sAmount) * 1_000_000));
      const result = await calcRoyalty(lookupNftId.trim(), amt, walletAddress || undefined);
      if (result !== null) {
        setRoyaltyCalc(BigInt(result));
      }
    } catch { /* silent */ }
  }, [lookupNftId, sAmount, walletAddress]);

  // ── Transfer ──────────────────────────────────────────────────────────────
  const handleTransfer = useCallback(async () => {
    if (!walletAddress) return setError("Connect wallet first");
    if (!xNftId.trim()) return setError("Enter an NFT ID");
    if (!xTo.trim()) return setError("Enter recipient address");
    setError(null);
    setIsTransferring(true);
    setTxStatus("Awaiting signature...");
    try {
      await transferNft(walletAddress, xNftId.trim(), walletAddress, xTo.trim());
      setTxStatus("Ownership transferred on-chain!");
      setXNftId(""); setXTo("");
      setTimeout(() => setTxStatus(null), 5000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Transaction failed");
      setTxStatus(null);
    } finally {
      setIsTransferring(false);
    }
  }, [walletAddress, xNftId, xTo]);

  // ── Record Sale ───────────────────────────────────────────────────────────
  const handleRecordSale = useCallback(async () => {
    if (!walletAddress) return setError("Connect wallet first");
    if (!sNftId.trim()) return setError("Enter an NFT ID");
    if (!sBuyer.trim()) return setError("Enter buyer address");
    if (!sToken.trim()) return setError("Enter token address (e.g. XLM)");
    if (!sAmount || parseFloat(sAmount) <= 0) return setError("Enter a valid sale amount");
    setError(null);
    setIsSelling(true);
    setTxStatus("Awaiting signature...");
    try {
      const amount = BigInt(Math.floor(parseFloat(sAmount) * 1_000_000));
      await recordSale(walletAddress, sNftId.trim(), sBuyer.trim(), sToken.trim(), amount);
      setTxStatus("Sale recorded! Royalty transferred to creator.");
      setSNftId(""); setSBuyer(""); setSToken(""); setSAmount("");
      setTimeout(() => setTxStatus(null), 5000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Transaction failed");
      setTxStatus(null);
    } finally {
      setIsSelling(false);
    }
  }, [walletAddress, sNftId, sBuyer, sToken, sAmount]);

  const tabs: { key: Tab; label: string; icon: React.ReactNode; color: string }[] = [
    { key: "register", label: "Register", icon: <NftIcon />, color: "#7c6cf0" },
    { key: "lookup", label: "Lookup", icon: <SearchIcon />, color: "#4fc3f7" },
    { key: "transfer", label: "Transfer", icon: <SwapIcon />, color: "#fbbf24" },
    { key: "sale", label: "Record Sale", icon: <DollarIcon />, color: "#34d399" },
  ];

  return (
    <div className="w-full max-w-2xl animate-fade-in-up-delayed">
      {/* Error Toast */}
      {error && (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-[#f87171]/15 bg-[#f87171]/[0.05] px-4 py-3 backdrop-blur-sm animate-slide-down">
          <span className="mt-0.5 text-[#f87171]"><AlertIcon /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[#f87171]/90">Error</p>
            <p className="text-xs text-[#f87171]/50 mt-0.5 break-all">{error}</p>
          </div>
          <button onClick={() => setError(null)} className="shrink-0 text-[#f87171]/30 hover:text-[#f87171]/70 text-lg leading-none">&times;</button>
        </div>
      )}

      {/* Success Toast */}
      {txStatus && (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-[#34d399]/15 bg-[#34d399]/[0.05] px-4 py-3 backdrop-blur-sm shadow-[0_0_30px_rgba(52,211,153,0.05)] animate-slide-down">
          <span className="text-[#34d399]">
            {txStatus.includes("on-chain") || txStatus.includes("transferred") || txStatus.includes("recorded") ? <CheckIcon /> : <SpinnerIcon />}
          </span>
          <span className="text-sm text-[#34d399]/90">{txStatus}</span>
        </div>
      )}

      {/* Main Card */}
      <Spotlight className="rounded-2xl">
        <AnimatedCard className="p-0" containerClassName="rounded-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/[0.06] px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#7c6cf0]/20 to-[#34d399]/20 border border-white/[0.06]">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#7c6cf0]">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white/90">NFT Royalty System</h3>
                <p className="text-[10px] text-white/25 font-mono mt-0.5">{truncate(CONTRACT_ADDRESS)}</p>
              </div>
            </div>
            <Badge variant="info" className="text-[10px]">Soroban</Badge>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-white/[0.06] px-2 overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => { setActiveTab(t.key); setError(null); setNftData(null); setRoyaltyCalc(null); }}
                className={cn(
                  "relative flex items-center gap-2 px-4 py-3.5 text-sm font-medium transition-all whitespace-nowrap",
                  activeTab === t.key ? "text-white/90" : "text-white/35 hover:text-white/55"
                )}
              >
                <span style={activeTab === t.key ? { color: t.color } : undefined}>{t.icon}</span>
                {t.label}
                {activeTab === t.key && (
                  <span
                    className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full transition-all"
                    style={{ background: `linear-gradient(to right, ${t.color}, ${t.color}66)` }}
                  />
                )}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="p-6">

            {/* ── Register ─────────────────────────────────────────────── */}
            {activeTab === "register" && (
              <div className="space-y-5">
                <MethodSignature name="register" params="(nft_id, creator, royalty_bps, uri)" color="#7c6cf0" />
                <Input
                  label="NFT ID"
                  value={regNftId}
                  onChange={(e) => setRegNftId(e.target.value)}
                  placeholder="e.g. ART-001, token_contract:G..."
                  hint="Unique identifier — can be any string or token contract address"
                />
                <Input
                  label="Creator Address"
                  value={regCreator}
                  onChange={(e) => setRegCreator(e.target.value)}
                  placeholder="G..."
                  hint="The address that will receive royalties on resales"
                />
                <Select
                  label="Royalty Rate (Basis Points)"
                  options={royaltyPresetOptions}
                  value={regBps}
                  onChange={setRegBps}
                />
                <Input
                  label="Royalty BPS"
                  type="number"
                  min={0}
                  max={10000}
                  value={regBps}
                  onChange={(e) => setRegBps(e.target.value)}
                  hint="1 bps = 0.01%. Max 10000 bps = 100%. 2500 = 25%"
                />
                <Input
                  label="URI (optional)"
                  value={regUri}
                  onChange={(e) => setRegUri(e.target.value)}
                  placeholder="ipfs://Qm... or https://..."
                />
                {walletAddress ? (
                  <ShimmerButton onClick={handleRegister} disabled={isRegistering} shimmerColor="#7c6cf0" className="w-full">
                    {isRegistering ? <><SpinnerIcon /> Registering...</> : <><NftIcon /> Register NFT</>}
                  </ShimmerButton>
                ) : (
                  <button onClick={onConnect} disabled={isConnecting}
                    className="w-full rounded-xl border border-dashed border-[#7c6cf0]/20 bg-[#7c6cf0]/[0.03] py-4 text-sm text-[#7c6cf0]/60 hover:border-[#7c6cf0]/30 hover:text-[#7c6cf0]/80 transition-all disabled:opacity-50">
                    Connect wallet to register
                  </button>
                )}
              </div>
            )}

            {/* ── Lookup ───────────────────────────────────────────────── */}
            {activeTab === "lookup" && (
              <div className="space-y-5">
                <MethodSignature name="get_nft / get_royalty" params="(nft_id)" color="#4fc3f7" />
                <Input
                  label="NFT ID"
                  value={lookupNftId}
                  onChange={(e) => setLookupNftId(e.target.value)}
                  placeholder="e.g. ART-001"
                />
                <ShimmerButton onClick={handleLookup} disabled={isLookingUp} shimmerColor="#4fc3f7" className="w-full">
                  {isLookingUp ? <><SpinnerIcon /> Querying...</> : <><SearchIcon /> Lookup NFT</>}
                </ShimmerButton>

                {nftData && (
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] overflow-hidden animate-fade-in-up">
                    <div className="border-b border-white/[0.06] px-4 py-3 flex items-center justify-between">
                      <span className="text-[10px] font-medium uppercase tracking-wider text-white/25">NFT Details</span>
                      <RoyaltyBadge bps={Number(nftData.royalty_bps)} />
                    </div>
                    <div className="p-4 space-y-3">
                      {[
                        { label: "NFT ID", value: lookupNftId },
                        { label: "Creator", value: truncate(String(nftData.creator)) },
                        { label: "Creator (full)", value: String(nftData.creator) },
                        { label: "Owner", value: truncate(String(nftData.owner)) },
                        { label: "Owner (full)", value: String(nftData.owner) },
                        { label: "Royalty", value: `${(Number(nftData.royalty_bps) / 100).toFixed(2)}% (${nftData.royalty_bps} bps)` },
                        { label: "URI", value: String(nftData.uri) },
                      ].map(({ label, value }) => (
                        <div key={label} className="flex items-start justify-between gap-4">
                          <span className="text-xs text-white/35 shrink-0">{label}</span>
                          <span className="font-mono text-xs text-white/80 text-right break-all">{value}</span>
                        </div>
                      ))}

                      {/* Royalty Calculator */}
                      <div className="mt-4 pt-4 border-t border-white/[0.06] space-y-3">
                        <span className="text-[10px] font-medium uppercase tracking-wider text-white/25">Royalty Calculator</span>
                        <Input
                          label="Sale Amount (XLM)"
                          type="number"
                          min={0}
                          value={sAmount}
                          onChange={(e) => { setSNftId(lookupNftId); setSAmount(e.target.value); }}
                          placeholder="e.g. 10"
                        />
                        <button
                          onClick={handleCalcRoyalty}
                          className="w-full rounded-lg border border-white/[0.06] bg-white/[0.02] py-2.5 text-xs text-white/50 hover:text-white/80 hover:border-white/[0.1] transition-all font-mono"
                        >
                          Calculate Royalty
                        </button>
                        {royaltyCalc !== null && (
                          <div className="rounded-lg border border-[#34d399]/15 bg-[#34d399]/[0.05] p-3 text-center">
                            <span className="text-[10px] text-[#34d399]/60 uppercase tracking-wider">Creator Receives</span>
                            <p className="text-lg font-bold font-mono text-[#34d399] mt-1">
                              {(Number(royaltyCalc) / 1_000_000).toFixed(6)} XLM
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── Transfer ────────────────────────────────────────────── */}
            {activeTab === "transfer" && (
              <div className="space-y-5">
                <MethodSignature name="transfer" params="(nft_id, from, to)" color="#fbbf24" />
                <Input
                  label="NFT ID"
                  value={xNftId}
                  onChange={(e) => setXNftId(e.target.value)}
                  placeholder="e.g. ART-001"
                  hint="Only the current owner can transfer"
                />
                <Input
                  label="Recipient Address"
                  value={xTo}
                  onChange={(e) => setXTo(e.target.value)}
                  placeholder="G..."
                />
                {walletAddress ? (
                  <>
                    <div className="rounded-lg border border-[#fbbf24]/10 bg-[#fbbf24]/[0.03] px-4 py-3">
                      <p className="text-[10px] text-[#fbbf24]/50">
                        You will transfer NFT <span className="font-mono text-[#fbbf24]/70">{xNftId || "(NFT ID)"}</span> as owner
                      </p>
                    </div>
                    <ShimmerButton onClick={handleTransfer} disabled={isTransferring} shimmerColor="#fbbf24" className="w-full">
                      {isTransferring ? <><SpinnerIcon /> Transferring...</> : <><SwapIcon /> Transfer Ownership</>}
                    </ShimmerButton>
                  </>
                ) : (
                  <button onClick={onConnect} disabled={isConnecting}
                    className="w-full rounded-xl border border-dashed border-[#fbbf24]/20 bg-[#fbbf24]/[0.03] py-4 text-sm text-[#fbbf24]/60 hover:border-[#fbbf24]/30 hover:text-[#fbbf24]/80 transition-all disabled:opacity-50">
                    Connect wallet to transfer
                  </button>
                )}
              </div>
            )}

            {/* ── Record Sale ─────────────────────────────────────────── */}
            {activeTab === "sale" && (
              <div className="space-y-5">
                <MethodSignature name="record_sale" params="(nft_id, buyer, token, amount)" color="#34d399" />
                <div className="rounded-xl border border-[#34d399]/10 bg-[#34d399]/[0.03] px-4 py-3">
                  <p className="text-[10px] text-[#34d399]/60">
                    Anyone can record a sale. The royalty is automatically transferred from the buyer to the creator.
                  </p>
                </div>
                <Input
                  label="NFT ID"
                  value={sNftId}
                  onChange={(e) => setSNftId(e.target.value)}
                  placeholder="e.g. ART-001"
                />
                <Input
                  label="Buyer Address"
                  value={sBuyer}
                  onChange={(e) => setSBuyer(e.target.value)}
                  placeholder="G..."
                  hint="The buyer's wallet (they authorize the royalty payment)"
                />
                <Input
                  label="Token Address"
                  value={sToken}
                  onChange={(e) => setSToken(e.target.value)}
                  placeholder="Native = no address needed"
                  hint="Leave empty for native XLM, or enter token contract"
                />
                <Input
                  label="Sale Amount (XLM)"
                  type="number"
                  min={0}
                  step={0.000001}
                  value={sAmount}
                  onChange={(e) => setSAmount(e.target.value)}
                  placeholder="e.g. 5.5"
                />
                {walletAddress ? (
                  <ShimmerButton onClick={handleRecordSale} disabled={isSelling} shimmerColor="#34d399" className="w-full">
                    {isSelling ? <><SpinnerIcon /> Processing...</> : <><DollarIcon /> Record Sale &amp; Pay Royalty</>}
                  </ShimmerButton>
                ) : (
                  <button onClick={onConnect} disabled={isConnecting}
                    className="w-full rounded-xl border border-dashed border-[#34d399]/20 bg-[#34d399]/[0.03] py-4 text-sm text-[#34d399]/60 hover:border-[#34d399]/30 hover:text-[#34d399]/80 transition-all disabled:opacity-50">
                    Connect wallet to record sale
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-white/[0.04] px-6 py-3 flex items-center justify-between">
            <p className="text-[10px] text-white/15">NFT Royalty System &middot; Soroban</p>
            <div className="flex items-center gap-2">
              {[
                { color: "bg-[#7c6cf0]/50", label: "Register" },
                { color: "bg-[#4fc3f7]/50", label: "Lookup" },
                { color: "bg-[#fbbf24]/50", label: "Transfer" },
                { color: "bg-[#34d399]/50", label: "Sale" },
              ].map((s) => (
                <span key={s.label} className="flex items-center gap-1.5">
                  <span className={cn("h-1 w-1 rounded-full", s.color)} />
                  <span className="font-mono text-[9px] text-white/15">{s.label}</span>
                </span>
              ))}
            </div>
          </div>
        </AnimatedCard>
      </Spotlight>
    </div>
  );
}
