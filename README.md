# FalconDB

FalconDB is a highly available, distributed, and fault-tolerant Key-Value store built from the ground up using Node.js. It implements a fully functional sharding architecture, Two-Phase Commit (2PC) for transactional integrity, and the Raft consensus algorithm for automated leader election and failover recovery.

The infrastructure is containerized using Podman, orchestrating a network of 13 interconnected nodes to ensure zero-downtime data availability and strict consistency.

## Architecture Overview

The system operates across three logical layers:

1. **Reverse Proxy (Routing & Sharding):** A single point of entry that intercepts incoming client requests. It deterministically normalizes JSON keys, calculates an MD5 hash, and applies a modulo operation to dynamically route the request to the correct data shard.
2. **Data Shards:** The database is divided into 3 distinct shards (`dn0`, `dn1`, `dn2`). Each shard is responsible for approximately 33% of the total key space.
3. **Data Nodes (Replication):** Each shard consists of 4 identical replicas (1 Leader, 3 Followers). They interact directly with the underlying Linux File System to store data.

## Core Technologies & Protocols

* **Raft Consensus Algorithm:** Ensures high availability. Followers maintain randomized election timeouts. If a Leader process fails, followers transition to candidates, request votes via Quorum, and elect a new Leader. The new Leader seamlessly updates the Reverse Proxy's routing table.
* **Two-Phase Commit (2PC):** Guarantees ACID properties for all write operations. 
  * **Prepare Phase:** Data is tentatively written to a secure `/tmp` directory.
  * **Commit Phase:** Only upon 100% follower acknowledgment, the file is atomically moved to the official `DBdata/` directory. Any node failure triggers a network-wide transaction abort.
* **Deterministic Hashing:** Implements native JavaScript object key sorting prior to MD5 hashing to resolve V8 memory non-ordering constraints, ensuring `{"a":1, "b":2}` and `{"b":2, "a":1}` map to the exact same storage block.

## Getting Started

### Prerequisites
* Docker and Docker Compose (or Podman)

### Installation & Deployment

1. Clone the repository and navigate to the project root:
```bash
git clone https://github.com/jfgmesquita/falconDB.git
cd falconDB
```

2. Start the cluster:
```bash
./bin/falconDBd start
```

## API Reference

The Reverse Proxy listens on port `4000` and accepts standard JSON HTTP requests.

**Create a Document (POST)**

```bash
curl -X POST "http://localhost:4000/db/c?key=user_profile" \
  -H "Content-Type: application/json" \
  -d '{"name":"John Doe", "role":"Admin"}'

```

**Read a Document (GET)**

```bash
curl -s -X GET "http://localhost:4000/db/r?key=user_profile"
```

**Update a Document (PUT)**

```bash
curl -X PUT "http://localhost:4000/db/u?key=user_profile" \
  -H "Content-Type: application/json" \
  -d '{"role":"SuperAdmin", "status":"Active"}'
```

**Delete a Document (DELETE)**

```bash
curl -X DELETE "http://localhost:4000/db/d?key=user_profile"
```

**Check System Statistics (GET)**
Fetches health and routing metrics from the Reverse Proxy and all active Leaders.

```bash
curl -s -X GET "http://localhost:4000/stat"
```

## License

This project is licensed under the MIT License - see the LICENSE file for details.