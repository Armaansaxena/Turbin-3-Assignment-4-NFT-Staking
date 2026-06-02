import { LiteSVM, FailedTransactionMetadata, TransactionMetadata } from "litesvm";
import * as anchor from "@coral-xyz/anchor";
import { 
    PublicKey, 
    Keypair, 
    SystemProgram, 
    Transaction, 
    Connection,
} from "@solana/web3.js";
import { 
    TOKEN_PROGRAM_ID, 
    getAssociatedTokenAddressSync, 
    ASSOCIATED_TOKEN_PROGRAM_ID 
} from "@solana/spl-token";
import { expect } from "chai";
import * as fs from "fs";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const idl = require("../target/idl/nft_staking.json");

// Program IDs
const PROGRAM_ID = new PublicKey("3oEva2qeyezuM7EjJavUZ8ybLvr9q98G32Y8mxnEWksm");
const MPL_CORE_ID = new PublicKey("CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d");

describe("nft-staking", () => {
    let svm: LiteSVM;
    let payer: Keypair;
    let admin: Keypair;
    let user: Keypair;
    let collection: Keypair;
    let asset: Keypair;
    let program: anchor.Program;

    before(async () => {
        svm = new LiteSVM();
        
        // Load programs
        svm.addProgramFromFile(PROGRAM_ID, "target/deploy/nft_staking.so");
        
        // Find mpl-core .so file
        const depsDir = "target/sbpf-solana-solana/release/deps";
        const deployDir = "target/deploy";
        let mplCoreFound = false;
        
        if (fs.existsSync(`${deployDir}/mpl_core.so`)) {
            svm.addProgramFromFile(MPL_CORE_ID, `${deployDir}/mpl_core.so`);
            mplCoreFound = true;
        } else if (fs.existsSync(depsDir)) {
            const files = fs.readdirSync(depsDir);
            const mplCoreSo = files.find(f => f.startsWith("mpl_core") && f.endsWith(".so") && fs.statSync(`${depsDir}/${f}`).size > 100000);
            if (mplCoreSo) {
                svm.addProgramFromFile(MPL_CORE_ID, `${depsDir}/${mplCoreSo}`);
                mplCoreFound = true;
            }
        }
        
        if (!mplCoreFound) {
            console.warn("Actual mpl_core.so not found, CPI calls to Metaplex Core will fail.");
        }

        payer = Keypair.generate();
        admin = Keypair.generate();
        user = Keypair.generate();
        collection = Keypair.generate();
        asset = Keypair.generate();

        const airdropAmount = BigInt(10 * 1e9);
        svm.airdrop(payer.publicKey, airdropAmount);
        svm.airdrop(admin.publicKey, airdropAmount);
        svm.airdrop(user.publicKey, airdropAmount);

        const wallet = new anchor.Wallet(payer);
        const connection = new Connection("http://localhost:8899"); 
        const provider = new anchor.AnchorProvider(connection, wallet, {});
        program = new anchor.Program(idl, provider);
    });

    async function sendTx(ixs: any[], signers: Keypair[]) {
        const tx = new Transaction();
        tx.add(...ixs);
        tx.recentBlockhash = svm.latestBlockhash();
        tx.feePayer = signers[0].publicKey;
        tx.sign(...signers);
        const result = svm.sendTransaction(tx);
        
        if (result instanceof FailedTransactionMetadata) {
            console.error("Transaction Failed!");
            console.error("Error:", result.err().toString());
            console.error("Logs:", result.meta().logs());
            return { err: result.err(), logs: result.meta().logs() };
        } else {
            return { err: null, logs: (result as TransactionMetadata).logs() };
        }
    }

    it("Is initialized!", async () => {
        const [config] = PublicKey.findProgramAddressSync(
            [Buffer.from("config"), collection.publicKey.toBuffer()],
            PROGRAM_ID
        );

        const [rewardsMint] = PublicKey.findProgramAddressSync(
            [Buffer.from("rewards_mint"), config.toBuffer()],
            PROGRAM_ID
        );

        const [updateAuthority] = PublicKey.findProgramAddressSync(
            [Buffer.from("update_authority"), collection.publicKey.toBuffer()],
            PROGRAM_ID
        );

        const ix = await program.methods
            .initialize(100, 0)
            .accounts({
                admin: admin.publicKey,
                config,
                collection: collection.publicKey,
                updateAuthority,
                rewardsMint,
                systemProgram: SystemProgram.programId,
                tokenProgram: TOKEN_PROGRAM_ID,
            })
            .instruction();

        const result = await sendTx([ix], [admin]);
        expect(result.err).to.be.null;
    });

    it("Creates a collection", async () => {
        const [updateAuthority] = PublicKey.findProgramAddressSync(
            [Buffer.from("update_authority"), collection.publicKey.toBuffer()],
            PROGRAM_ID
        );

        const ix = await program.methods
            .createCollection("Test Collection", "https://test.com")
            .accounts({
                payer: admin.publicKey,
                collection: collection.publicKey,
                updateAuthority,
                systemProgram: SystemProgram.programId,
                mplCoreProgram: MPL_CORE_ID,
            })
            .instruction();

        const result = await sendTx([ix], [admin, collection]);
        expect(result.err).to.be.null;
    });

    it("Mints an asset", async () => {
        const [updateAuthority] = PublicKey.findProgramAddressSync(
            [Buffer.from("update_authority"), collection.publicKey.toBuffer()],
            PROGRAM_ID
        );

        const ix = await program.methods
            .mintAsset("Test Asset", "https://test.com/asset")
            .accounts({
                user: user.publicKey,
                asset: asset.publicKey,
                collection: collection.publicKey,
                updateAuthority,
                systemProgram: SystemProgram.programId,
                mplCoreProgram: MPL_CORE_ID,
            })
            .instruction();

        const result = await sendTx([ix], [user, asset]);
        expect(result.err).to.be.null;
    });

    it("Stakes the asset", async () => {
        const [config] = PublicKey.findProgramAddressSync(
            [Buffer.from("config"), collection.publicKey.toBuffer()],
            PROGRAM_ID
        );

        const [updateAuthority] = PublicKey.findProgramAddressSync(
            [Buffer.from("update_authority"), collection.publicKey.toBuffer()],
            PROGRAM_ID
        );

        const [stakeState] = PublicKey.findProgramAddressSync(
            [Buffer.from("stake"), asset.publicKey.toBuffer()],
            PROGRAM_ID
        );

        const ix = await program.methods
            .stake()
            .accounts({
                owner: user.publicKey,
                config,
                asset: asset.publicKey,
                collection: collection.publicKey,
                updateAuthority,
                stakeState,
                systemProgram: SystemProgram.programId,
                mplCoreProgram: MPL_CORE_ID,
            })
            .instruction();

        const result = await sendTx([ix], [user]);
        expect(result.err).to.be.null;
    });

    it("Unstakes the asset", async () => {
        const [config] = PublicKey.findProgramAddressSync(
            [Buffer.from("config"), collection.publicKey.toBuffer()],
            PROGRAM_ID
        );

        const [rewardsMint] = PublicKey.findProgramAddressSync(
            [Buffer.from("rewards_mint"), config.toBuffer()],
            PROGRAM_ID
        );

        const [updateAuthority] = PublicKey.findProgramAddressSync(
            [Buffer.from("update_authority"), collection.publicKey.toBuffer()],
            PROGRAM_ID
        );

        const userRewardsAta = getAssociatedTokenAddressSync(
            rewardsMint,
            user.publicKey
        );

        // Warp time to earn rewards
        const clock = svm.getClock();
        clock.unixTimestamp += BigInt(86400);
        svm.setClock(clock);

        const ix = await program.methods
            .unstake()
            .accounts({
                owner: user.publicKey,
                config,
                asset: asset.publicKey,
                collection: collection.publicKey,
                updateAuthority,
                rewardsMint,
                userRewardsAta,
                tokenProgram: TOKEN_PROGRAM_ID,
                associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
                systemProgram: SystemProgram.programId,
                mplCoreProgram: MPL_CORE_ID,
            })
            .instruction();

        const result = await sendTx([ix], [user]);
        expect(result.err).to.be.null;

        const ataInfo = svm.getAccount(userRewardsAta);
        expect(ataInfo).to.not.be.null;
    });
});
