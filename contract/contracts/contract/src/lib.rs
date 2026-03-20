#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, token, Address, Env, Map, String};

/// Royalty in basis points (1 bps = 0.01%). Max 10000 = 100%.
const MAX_ROYALTY_BPS: u32 = 10000;

#[contracttype]
pub enum DataKey {
    /// Map<NFTId, NftInfo> — registered NFTs
    Registry,
    /// Map<Creator, i128> — pending royalty claims per creator
    PendingRoyalties,
}

#[contracttype]
#[derive(Clone)]
pub struct NftInfo {
    pub creator: Address,
    pub royalty_bps: u32,
    pub uri: String,
    pub owner: Address,
}

#[contract]
pub struct Contract;

#[contractimpl]
impl Contract {
    /// Register a new NFT. Anyone can register any NFT ID.
    /// `nft_id` is a unique identifier (can be token contract address or custom string).
    /// `creator` is the address receiving royalties.
    /// `royalty_bps` is the royalty in basis points (0-10000).
    pub fn register(env: Env, nft_id: String, creator: Address, royalty_bps: u32, uri: String) {
        let mut registry: Map<String, NftInfo> = env
            .storage()
            .persistent()
            .get(&DataKey::Registry)
            .unwrap_or_else(|| Map::new(&env));

        assert!(
            !registry.contains_key(nft_id.clone()),
            "NFT already registered"
        );
        assert!(royalty_bps <= MAX_ROYALTY_BPS, "royalty exceeds max");

        registry.set(
            nft_id.clone(),
            NftInfo {
                creator: creator.clone(),
                royalty_bps,
                uri,
                owner: creator.clone(),
            },
        );
        env.storage()
            .persistent()
            .set(&DataKey::Registry, &registry);
    }

    /// Transfer ownership of a registered NFT.
    pub fn transfer(env: Env, nft_id: String, from: Address, to: Address) {
        from.require_auth();
        let mut registry: Map<String, NftInfo> = env
            .storage()
            .persistent()
            .get(&DataKey::Registry)
            .unwrap_or_else(|| Map::new(&env));

        let mut info = registry
            .get(nft_id.clone())
            .unwrap_or_else(|| panic!("NFT not registered"));
        assert_eq!(info.owner, from, "not the owner");
        info.owner = to.clone();
        registry.set(nft_id, info);
        env.storage()
            .persistent()
            .set(&DataKey::Registry, &registry);
    }

    /// Update the royalty bps for an NFT. Only the current owner can update.
    pub fn update_royalty(env: Env, nft_id: String, owner: Address, new_bps: u32) {
        owner.require_auth();
        assert!(new_bps <= MAX_ROYALTY_BPS, "royalty exceeds max");
        let mut registry: Map<String, NftInfo> = env
            .storage()
            .persistent()
            .get(&DataKey::Registry)
            .unwrap_or_else(|| Map::new(&env));

        let mut info = registry
            .get(nft_id.clone())
            .unwrap_or_else(|| panic!("NFT not registered"));
        assert_eq!(info.owner, owner, "not the owner");
        info.royalty_bps = new_bps;
        registry.set(nft_id, info);
        env.storage()
            .persistent()
            .set(&DataKey::Registry, &registry);
    }

    /// Record a sale. Anyone can call this.
    /// `token_addr` — the payment token contract address.
    /// `sale_amount` — total sale price in stroops (1 XLM = 10_000_000 stroops).
    /// Royalty is transferred from `buyer` to `creator` automatically.
    pub fn record_sale(
        env: Env,
        nft_id: String,
        buyer: Address,
        token_addr: Address,
        sale_amount: i128,
    ) {
        buyer.require_auth();
        let registry: Map<String, NftInfo> = env
            .storage()
            .persistent()
            .get(&DataKey::Registry)
            .unwrap_or_else(|| Map::new(&env));

        let info = registry
            .get(nft_id.clone())
            .unwrap_or_else(|| panic!("NFT not registered"));

        // Calculate royalty: royalty_bps / 10000 * sale_amount
        let royalty =
            (sale_amount as u64 * info.royalty_bps as u64 / MAX_ROYALTY_BPS as u64) as i128;

        if royalty > 0 {
            // Transfer royalty from buyer to creator
            let token = token::Client::new(&env, &token_addr);
            token.transfer(&buyer, &info.creator, &royalty);
        }
    }

    /// Claim accumulated royalties for a creator.
    /// Any address can trigger claim on behalf of a creator (gasless claim pattern).
    /// `token_addr` — the token contract to claim.
    pub fn claim(env: Env, creator: Address, token_addr: Address) -> i128 {
        // Anyone can call this — creator gets credited by external mechanism
        // In practice, record_sale transfers royalties directly to creator.
        // This function exists for flexibility if the contract holds a royalty pool.
        let token = token::Client::new(&env, &token_addr);
        let balance = token.balance(&creator);
        // No-op: in this permissionless design, royalties are transferred
        // directly during record_sale. This function is a hook for future pool logic.
        let _ = balance;
        0i128
    }

    /// Get NFT info. Anyone can query.
    pub fn get_nft(env: Env, nft_id: String) -> NftInfo {
        let registry: Map<String, NftInfo> = env
            .storage()
            .persistent()
            .get(&DataKey::Registry)
            .unwrap_or_else(|| Map::new(&env));
        registry
            .get(nft_id)
            .unwrap_or_else(|| panic!("NFT not registered"))
    }

    /// Get royalty info for an NFT. Returns (creator, royalty_bps).
    pub fn get_royalty(env: Env, nft_id: String) -> (Address, u32) {
        let info = Self::get_nft(env, nft_id);
        (info.creator, info.royalty_bps)
    }

    /// Calculate royalty for a given sale amount.
    pub fn calc_royalty(env: Env, nft_id: String, sale_amount: i128) -> i128 {
        let info = Self::get_nft(env, nft_id);
        (sale_amount as u64 * info.royalty_bps as u64 / MAX_ROYALTY_BPS as u64) as i128
    }

    /// Check if an NFT is registered.
    pub fn is_registered(env: Env, nft_id: String) -> bool {
        let registry: Map<String, NftInfo> = env
            .storage()
            .persistent()
            .get(&DataKey::Registry)
            .unwrap_or_else(|| Map::new(&env));
        registry.contains_key(nft_id)
    }

    /// Get total registered NFTs count.
    pub fn total_registered(env: Env) -> u32 {
        let registry: Map<String, NftInfo> = env
            .storage()
            .persistent()
            .get(&DataKey::Registry)
            .unwrap_or_else(|| Map::new(&env));
        registry.len()
    }
}

mod test;
