#![cfg(test)]
use super::*;
use soroban_sdk::testutils::Address as _;
use soroban_sdk::{Address, Env, String};

// ─── Registration ────────────────────────────────────────────────────────────

#[test]
fn test_register_nft_permissionless() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);

    // Anyone can register — no permission needed beyond auth
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &2500, // 25%
        &String::from_str(&env, "ipfs://meta/001"),
    );

    let info = client.get_nft(&String::from_str(&env, "NFT-001"));
    assert_eq!(info.creator, alice);
    assert_eq!(info.royalty_bps, 2500);
    assert_eq!(info.owner, alice);
    assert_eq!(info.uri, String::from_str(&env, "ipfs://meta/001"));
}

#[test]
fn test_register_multiple_nfts_anyone() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let carol = Address::generate(&env);

    // Anyone can register any NFT
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &1000,
        &String::from_str(&env, "uri1"),
    );
    client.register(
        &String::from_str(&env, "NFT-002"),
        &bob,
        &500,
        &String::from_str(&env, "uri2"),
    );
    client.register(
        &String::from_str(&env, "NFT-003"),
        &carol,
        &0,
        &String::from_str(&env, "uri3"),
    );

    assert_eq!(client.total_registered(), 3);
    assert!(client.is_registered(&String::from_str(&env, "NFT-001")));
    assert!(client.is_registered(&String::from_str(&env, "NFT-002")));
    assert!(client.is_registered(&String::from_str(&env, "NFT-003")));
}

#[test]
#[should_panic(expected = "NFT already registered")]
fn test_duplicate_registration_fails() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &1000,
        &String::from_str(&env, "uri"),
    );
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &2000,
        &String::from_str(&env, "uri2"),
    );
}

#[test]
fn test_zero_royalty_allowed() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    client.register(
        &String::from_str(&env, "FREE-001"),
        &alice,
        &0,
        &String::from_str(&env, "uri"),
    );

    let (creator, bps) = client.get_royalty(&String::from_str(&env, "FREE-001"));
    assert_eq!(creator, alice);
    assert_eq!(bps, 0);
}

// ─── Royalty Queries ──────────────────────────────────────────────────────────

#[test]
fn test_get_royalty_info() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &2500,
        &String::from_str(&env, "uri"),
    );

    let (creator, bps) = client.get_royalty(&String::from_str(&env, "NFT-001"));
    assert_eq!(creator, alice);
    assert_eq!(bps, 2500);
}

#[test]
fn test_calc_royalty() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &2500,
        &String::from_str(&env, "uri"),
    );

    // 25% of 100_000_000 = 25_000_000
    assert_eq!(
        client.calc_royalty(&String::from_str(&env, "NFT-001"), &100_000_000i128),
        25_000_000i128
    );

    // 25% of 1_000_000 = 250_000
    assert_eq!(
        client.calc_royalty(&String::from_str(&env, "NFT-001"), &1_000_000i128),
        250_000i128
    );
}

#[test]
fn test_calc_royalty_10_percent() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &1000,
        &String::from_str(&env, "uri"),
    ); // 10%

    assert_eq!(
        client.calc_royalty(&String::from_str(&env, "NFT-001"), &1_000_000i128),
        100_000i128
    );
}

// ─── Transfer ─────────────────────────────────────────────────────────────────

#[test]
fn test_transfer_nft() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &1000,
        &String::from_str(&env, "uri"),
    );

    client.transfer(&String::from_str(&env, "NFT-001"), &alice, &bob);

    let info = client.get_nft(&String::from_str(&env, "NFT-001"));
    assert_eq!(info.owner, bob);
    assert_eq!(info.creator, alice); // creator stays the same
}

#[test]
fn test_transfer_requires_auth() {
    let env = Env::default();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let carol = Address::generate(&env);

    // Register as Alice, but Carol (not the owner) tries to transfer
    env.mock_all_auths();
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &1000,
        &String::from_str(&env, "uri"),
    );

    // Carol has no auth setup — trying to transfer as Carol should fail
    // We need to mock Carol's auth to even call, but it will fail ownership check
    env.mock_all_auths();
    let carol_client = ContractClient::new(&env, &contract_id);
    assert!(carol_client
        .try_transfer(&String::from_str(&env, "NFT-001"), &carol, &bob)
        .is_err());
}

#[test]
fn test_transfer_to_new_owner_then_transfer_again() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let carol = Address::generate(&env);
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &1000,
        &String::from_str(&env, "uri"),
    );

    client.transfer(&String::from_str(&env, "NFT-001"), &alice, &bob);
    client.transfer(&String::from_str(&env, "NFT-001"), &bob, &carol);

    let info = client.get_nft(&String::from_str(&env, "NFT-001"));
    assert_eq!(info.owner, carol);
    assert_eq!(info.creator, alice); // creator is IMMUTABLE
}

// ─── Update Royalty ───────────────────────────────────────────────────────────

#[test]
fn test_update_royalty_by_owner() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &1000,
        &String::from_str(&env, "uri"),
    );

    client.update_royalty(&String::from_str(&env, "NFT-001"), &alice, &5000);

    let (creator, bps) = client.get_royalty(&String::from_str(&env, "NFT-001"));
    assert_eq!(bps, 5000);
    assert_eq!(creator, alice);
}

#[test]
fn test_update_royalty_after_transfer() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &1000,
        &String::from_str(&env, "uri"),
    );

    // Transfer to Bob
    client.transfer(&String::from_str(&env, "NFT-001"), &alice, &bob);

    // Bob (new owner) can update royalty
    client.update_royalty(&String::from_str(&env, "NFT-001"), &bob, &7500);

    let (creator, bps) = client.get_royalty(&String::from_str(&env, "NFT-001"));
    assert_eq!(bps, 7500);
    // Creator is still Alice
    assert_eq!(creator, alice);
}

#[test]
fn test_update_royalty_requires_owner() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &1000,
        &String::from_str(&env, "uri"),
    );

    // Bob (not owner) tries to update royalty — should fail
    assert!(client
        .try_update_royalty(&String::from_str(&env, "NFT-001"), &bob, &5000)
        .is_err());
}

#[test]
#[should_panic(expected = "royalty exceeds max")]
fn test_royalty_cannot_exceed_max() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &1000,
        &String::from_str(&env, "uri"),
    );

    // 105% royalty — exceeds 100% max
    client.update_royalty(&String::from_str(&env, "NFT-001"), &alice, &10500);
}

#[test]
fn test_max_royalty_allowed() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &10000,
        &String::from_str(&env, "uri"),
    );

    assert_eq!(
        client.get_royalty(&String::from_str(&env, "NFT-001")).1,
        10000
    );
}

// ─── Query Errors ─────────────────────────────────────────────────────────────

#[test]
#[should_panic(expected = "NFT not registered")]
fn test_get_nft_not_registered() {
    let env = Env::default();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    client.get_nft(&String::from_str(&env, "DOES-NOT-EXIST"));
}

#[test]
fn test_is_registered_false() {
    let env = Env::default();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    assert!(!client.is_registered(&String::from_str(&env, "NOT-REAL")));
}

#[test]
fn test_total_registered_zero() {
    let env = Env::default();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    assert_eq!(client.total_registered(), 0);
}

// ─── Transfer Unauthorized ───────────────────────────────────────────────────

#[test]
fn test_transfer_wrong_owner_fails() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let carol = Address::generate(&env);
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &1000,
        &String::from_str(&env, "uri"),
    );

    // Bob tries to transfer Alice's NFT — fails
    assert!(client
        .try_transfer(&String::from_str(&env, "NFT-001"), &bob, &carol)
        .is_err());
}

// ─── Edge Cases ──────────────────────────────────────────────────────────────

#[test]
fn test_creator_never_changes() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let carol = Address::generate(&env);
    client.register(
        &String::from_str(&env, "NFT-001"),
        &alice,
        &1000,
        &String::from_str(&env, "uri"),
    );

    // Alice → Bob → Carol
    client.transfer(&String::from_str(&env, "NFT-001"), &alice, &bob);
    client.transfer(&String::from_str(&env, "NFT-001"), &bob, &carol);

    // Creator is always Alice
    let (creator, _) = client.get_royalty(&String::from_str(&env, "NFT-001"));
    assert_eq!(creator, alice);
}

#[test]
fn test_calc_royalty_zero_bps() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    client.register(
        &String::from_str(&env, "FREE-001"),
        &alice,
        &0,
        &String::from_str(&env, "uri"),
    );

    assert_eq!(
        client.calc_royalty(&String::from_str(&env, "FREE-001"), &1_000_000i128),
        0i128
    );
}
