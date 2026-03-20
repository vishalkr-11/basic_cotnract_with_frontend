"use client";

import {
  Contract,
  Networks,
  TransactionBuilder,
  Keypair,
  xdr,
  Address,
  nativeToScVal,
  scValToNative,
  rpc,
} from "@stellar/stellar-sdk";
import {
  isConnected,
  getAddress,
  signTransaction,
  setAllowed,
  isAllowed,
  requestAccess,
} from "@stellar/freighter-api";

// ============================================================
// CONSTANTS — Update these for your contract
// ============================================================

/** Your deployed Soroban contract ID (update after deployment) */
export const CONTRACT_ADDRESS =
  "CBE3IIEYZKIGP56IDOAJ7NYXG5CGB5GRNCCRSPLCMK7WF7VEF3XM4PAV";
/** Network passphrase (testnet by default) */
export const NETWORK_PASSPHRASE = Networks.TESTNET;

/** Soroban RPC URL */
export const RPC_URL = "https://soroban-testnet.stellar.org";

/** Horizon URL */
export const HORIZON_URL = "https://horizon-testnet.stellar.org";

/** Network name for Freighter */
export const NETWORK = "TESTNET";

// ============================================================
// RPC Server Instance
// ============================================================

const server = new rpc.Server(RPC_URL);

// ============================================================
// Wallet Helpers
// ============================================================

export async function checkConnection(): Promise<boolean> {
  const result = await isConnected();
  return result.isConnected;
}

export async function connectWallet(): Promise<string> {
  const connResult = await isConnected();
  if (!connResult.isConnected) {
    throw new Error("Freighter extension is not installed or not available.");
  }

  const allowedResult = await isAllowed();
  if (!allowedResult.isAllowed) {
    await setAllowed();
    await requestAccess();
  }

  const { address } = await getAddress();
  if (!address) {
    throw new Error("Could not retrieve wallet address from Freighter.");
  }
  return address;
}

export async function getWalletAddress(): Promise<string | null> {
  try {
    const connResult = await isConnected();
    if (!connResult.isConnected) return null;

    const allowedResult = await isAllowed();
    if (!allowedResult.isAllowed) return null;

    const { address } = await getAddress();
    return address || null;
  } catch {
    return null;
  }
}

// ============================================================
// Contract Interaction Helpers
// ============================================================

export async function callContract(
  method: string,
  params: xdr.ScVal[] = [],
  caller: string,
  sign: boolean = true
) {
  const contract = new Contract(CONTRACT_ADDRESS);
  const account = await server.getAccount(caller);

  const tx = new TransactionBuilder(account, {
    fee: "100",
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call(method, ...params))
    .setTimeout(30)
    .build();

  const simulated = await server.simulateTransaction(tx);

  if (rpc.Api.isSimulationError(simulated)) {
    throw new Error(
      `Simulation failed: ${(simulated as rpc.Api.SimulateTransactionErrorResponse).error}`
    );
  }

  if (!sign) {
    return simulated;
  }

  const prepared = rpc.assembleTransaction(tx, simulated).build();

  const { signedTxXdr } = await signTransaction(prepared.toXDR(), {
    networkPassphrase: NETWORK_PASSPHRASE,
  });

  const txToSubmit = TransactionBuilder.fromXDR(signedTxXdr, NETWORK_PASSPHRASE);

  const result = await server.sendTransaction(txToSubmit);

  if (result.status === "ERROR") {
    throw new Error(`Transaction submission failed: ${result.status}`);
  }

  let getResult = await server.getTransaction(result.hash);
  while (getResult.status === "NOT_FOUND") {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    getResult = await server.getTransaction(result.hash);
  }

  if (getResult.status === "FAILED") {
    throw new Error("Transaction failed on chain.");
  }

  return getResult;
}

export async function readContract(
  method: string,
  params: xdr.ScVal[] = [],
  caller?: string
) {
  const account =
    caller || Keypair.random().publicKey();
  const sim = await callContract(method, params, account, false);
  if (
    rpc.Api.isSimulationSuccess(sim as rpc.Api.SimulateTransactionResponse) &&
    (sim as rpc.Api.SimulateTransactionSuccessResponse).result
  ) {
    return scValToNative(
      (sim as rpc.Api.SimulateTransactionSuccessResponse).result!.retval
    );
  }
  return null;
}

// ============================================================
// ScVal Conversion Helpers
// ============================================================

export function toScValString(value: string): xdr.ScVal {
  return nativeToScVal(value, { type: "string" });
}

export function toScValU32(value: number): xdr.ScVal {
  return nativeToScVal(value, { type: "u32" });
}

export function toScValI128(value: bigint): xdr.ScVal {
  return nativeToScVal(value, { type: "i128" });
}

export function toScValAddress(address: string): xdr.ScVal {
  return new Address(address).toScVal();
}

export function toScValBool(value: boolean): xdr.ScVal {
  return nativeToScVal(value, { type: "bool" });
}

// ============================================================
// NFT Royalty System — Contract Methods
// ============================================================

/**
 * Register a new NFT with royalty info.
 * Anyone can register any NFT — fully permissionless.
 */
export async function registerNft(
  caller: string,
  nftId: string,
  creator: string,
  royaltyBps: number,
  uri: string
) {
  return callContract(
    "register",
    [
      toScValString(nftId),
      toScValAddress(creator),
      toScValU32(royaltyBps),
      toScValString(uri),
    ],
    caller,
    true
  );
}

/**
 * Transfer NFT ownership. Only the current owner can transfer.
 */
export async function transferNft(
  caller: string,
  nftId: string,
  from: string,
  to: string
) {
  return callContract(
    "transfer",
    [
      toScValString(nftId),
      toScValAddress(from),
      toScValAddress(to),
    ],
    caller,
    true
  );
}

/**
 * Update royalty bps. Only the current owner can update.
 */
export async function updateRoyalty(
  caller: string,
  nftId: string,
  owner: string,
  newBps: number
) {
  return callContract(
    "update_royalty",
    [
      toScValString(nftId),
      toScValAddress(owner),
      toScValU32(newBps),
    ],
    caller,
    true
  );
}

/**
 * Record a sale. Anyone can call this.
 * Royalty is transferred from buyer to creator automatically.
 */
export async function recordSale(
  caller: string,
  nftId: string,
  buyer: string,
  tokenAddr: string,
  saleAmount: bigint
) {
  return callContract(
    "record_sale",
    [
      toScValString(nftId),
      toScValAddress(buyer),
      toScValAddress(tokenAddr),
      toScValI128(saleAmount),
    ],
    caller,
    true
  );
}

/**
 * Get full NFT info. Returns { creator, royalty_bps, uri, owner } or null.
 */
export async function getNft(nftId: string, caller?: string) {
  return readContract(
    "get_nft",
    [toScValString(nftId)],
    caller
  );
}

/**
 * Get royalty info. Returns [creator_address, royalty_bps] or null.
 */
export async function getRoyalty(nftId: string, caller?: string) {
  return readContract(
    "get_royalty",
    [toScValString(nftId)],
    caller
  );
}

/**
 * Calculate royalty for a sale amount. Returns the royalty amount.
 */
export async function calcRoyalty(nftId: string, saleAmount: bigint, caller?: string) {
  return readContract(
    "calc_royalty",
    [toScValString(nftId), toScValI128(saleAmount)],
    caller
  );
}

/**
 * Check if an NFT is registered.
 */
export async function isRegistered(nftId: string, caller?: string) {
  return readContract(
    "is_registered",
    [toScValString(nftId)],
    caller
  );
}

/**
 * Get total number of registered NFTs.
 */
export async function totalRegistered(caller?: string) {
  return readContract("total_registered", [], caller);
}

export { nativeToScVal, scValToNative, Address, xdr };
