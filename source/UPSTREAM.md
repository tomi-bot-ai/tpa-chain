# Upstream source and TPA patch

The TPA daemon is based on https://github.com/cosmos/cosmos-sdk/tree/v0.50.14, exact commit `f2e6295b662fdb27ea33da1296c29588ccdaab42`. The local TPA source commit `46165e2c4a161bb614f866a068c8df3b5ebca4a4` contains the project-specific changes. The canonical source delta is [tpa-chain.patch](tpa-chain.patch). It modifies five files (eight insertions, eight deletions).

The SDK code is distributed under its original license; see [COSMOS-SDK-LICENSE](../licenses/COSMOS-SDK-LICENSE). The upstream tree is not duplicated here; use the pinned build instructions to assemble the full source. No license has been assigned to TPA-specific documentation by this preparation task.
