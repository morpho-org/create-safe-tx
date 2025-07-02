import { spawnSync } from "child_process";
import {
  Contract,
  FunctionFragment,
  getDefaultProvider,
  isAddress,
  isHexString,
  parseUnits,
  toBigInt,
  ZeroAddress,
} from "ethers";
import { TransactionType, encodeMulti, MetaTransaction, OperationType, encodeSingle } from "ethers-multisend";
import { writeFileSync } from "fs";

import { input, select } from "@inquirer/prompts";

import { inputAddress, inputNumber, trial } from "./utils";

// zkSync Era specific multisend addresses
const ZKSYNC_ERA_MULTISEND = "0x309D0B190FeCCa8e1D5D8309a16F7e3CB133E885";
const ZKSYNC_ERA_MULTISEND_CALL_ONLY = "0x0408EF011960d02349d50286D20531229BCef773";
// zkSync Era chain IDs
const ZKSYNC_ERA_MAINNET_CHAIN_ID = 324;

const operationTypes = {
  Call: OperationType.Call,
  DelegateCall: OperationType.DelegateCall,
};

const detectZkSyncNetwork = async (provider: string): Promise<boolean | null> => {
  if (provider) {
    const ethersProvider = getDefaultProvider(provider);
    const network = await ethersProvider.getNetwork();
    return network.chainId === BigInt(ZKSYNC_ERA_MAINNET_CHAIN_ID);
  }
  return null;

};

export const createSafeTx = async (provider: string) => {
  const nbTxs = parseInt(
    await inputNumber({
      message: "How many transactions do you want to batch?",
      default: "1",
      min: 1,
    })
  );
  const gasToken = await inputAddress({
    message: `With which ERC20 token do you want to pay gas? (default: ETH)`,
    default: "0x0000000000000000000000000000000000000000",
  });

  let txs: MetaTransaction[] = [];
  for (const index of new Array(nbTxs).fill(0).map((_, index) => index)) {
    console.log(
      `\n      --- Transaction ${(index + 1).toString().padStart(2, "0")}/${nbTxs.toString().padStart(2, "0")} ---\n`
    );

    const prefix = `  `;

    const txType = (await select({
      message: prefix + `Type of transaction:`,
      choices: [
        { name: "Contract call", value: TransactionType.callContract },
        { name: "ERC20 transfer", value: TransactionType.transferFunds },
        { name: "ERC721/ERC1155 transfer", value: TransactionType.transferCollectible },
        { name: "Raw transaction", value: TransactionType.raw },
      ],
    })) as TransactionType;

    let to = "0x";
    let data = "0x";
    let value = "0";

    switch (txType) {
      case TransactionType.callContract:
        to = await inputAddress({ message: prefix + `Contract address` });

        const functionSignature = await input({
          message: prefix + `Function signature`,
          validate: trial((value) => !!FunctionFragment.from(`function ${value}`), "Invalid function signature"),
        });
        const fragment = FunctionFragment.from(`function ${functionSignature}`);

        const values = [];
        for (const { param, index } of fragment.inputs.map((param, index) => ({ param, index }))) {
          const value = await input({
            message: prefix + `   ${param.name || "Parameter #" + index} (${param.type})`,
            validate: (value) => {
              const process = spawnSync("cast", ["abi-encode", `function(${param.type})`, value]); // Using cast because it reads human JSON.

              const res = process.stdout.toString().trim();
              if (!isHexString(res)) return `Invalid value "${value}" for type "${param.type}"`;

              return true;
            },
          });

          values.push(value);
        }

        const subprocess = spawnSync("cast", ["calldata", fragment.format("sighash")].concat(values));

        data = subprocess.stdout.toString().trim();
        if (!isHexString(data))
          throw Error(`An error happened when encoding calldata:\n${data}\n${subprocess.stderr.toString().trim()}`);

        value = await inputNumber({
          message: prefix + `Value (ETH)`,
          default: "0",
          min: 0,
        });

        const operationType = (await select({
          message: prefix + `Operation type`,
          choices: Object.keys(operationTypes).map((operationType) => ({
            name: operationType,
            value: operationType,
          })),
        })) as keyof typeof operationTypes;

        txs.push({ to, data, value, operation: operationTypes[operationType] });

        break;

      case TransactionType.transferFunds:
        let decimals!: number;
        const token = await input({
          message: prefix + `Token address`,
          validate: trial(async (value) => {
            if (!isAddress(value)) return "Invalid address";

            const erc20 = new Contract(
              value,
              ["function decimals() view returns (uint8)"],
              getDefaultProvider(provider)
            );
            decimals = await erc20.decimals();

            return true;
          }, "Invalid ERC20 address"),
        });

        to = await inputAddress({ message: prefix + `Recipient address` });
        const amount = await input({
          message: prefix + `Amount`,
          validate: trial((value) => !!parseUnits(value, decimals), "Invalid amount"),
        });

        txs.push(encodeSingle({ id: "", type: txType, to, token, amount: amount.toString(), decimals }));

        break;

      case TransactionType.transferCollectible:
        const collectible = await inputAddress({
          message: prefix + `Collectible address`,
        });

        const from = await inputAddress({
          message: prefix + `From address`,
          default: process.env.SAFE,
        });
        to = await inputAddress({ message: prefix + `Recipient address` });

        const tokenId = await input({
          message: prefix + `Token ID`,
          validate: trial((value) => !!toBigInt(value), "Invalid token ID"),
        });

        txs.push(encodeSingle({ id: "", type: txType, to, address: collectible, from, tokenId }));

        break;

      case TransactionType.raw:
        to = await inputAddress({ message: prefix + `Target address` });
        data = await input({
          message: prefix + `Calldata`,
          validate: trial((value) => isHexString(value), "Invalid calldata"),
        });

        value = await inputNumber({
          message: prefix + `Value (ETH)`,
          default: "0",
          min: 0,
        });

        txs.push(encodeSingle({ id: "", type: txType, to, data, value }));

        break;

      default:
        throw Error(`Unknown transaction type: "${txType}"`);
    }
  }

  let tx: MetaTransaction;

  if (txs.length > 1) {
    let isZkSync = await detectZkSyncNetwork(provider);
    if (isZkSync === null) {
      isZkSync = await select({
        message: "Unable to detect network. Is your network zkSync?",
        choices: [
          { name: "No", value: false },
          { name: "Yes", value: true },
        ],
      });
    } else if (isZkSync) {
      console.log("✅ Detected zkSync Era network");
    }

    if (isZkSync) {
      // Check if any transactions are delegate calls
      const hasDelegateCalls = txs.some(t => t.operation === OperationType.DelegateCall);
      const multisendAddress = hasDelegateCalls ? ZKSYNC_ERA_MULTISEND : ZKSYNC_ERA_MULTISEND_CALL_ONLY;
      tx = encodeMulti(txs, multisendAddress);
    } else {
      // Use default multisend logic for other networks
      tx = encodeMulti(txs);
      console.log(`⚠️  Warning: Please verify the multisend contract address (${tx.to}) is correct for your network.`);
    }
  } else {
    tx = txs[0];
  }

  writeFileSync(
    "tx.json",
    JSON.stringify(
      {
        operation: 0,
        safeTxGas: 0,
        baseGas: 0,
        gasPrice: 0,
        gasToken,
        refundReceiver: ZeroAddress,
        ...tx,
      },
      undefined,
      4
    )
  );
};
