const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DEX", function () {
  let dex, tokenA, tokenB;
  let owner, addr1, addr2;

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();

    // Deploy mock tokens
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    tokenA = await MockERC20.deploy("Token A", "TKA");
    tokenB = await MockERC20.deploy("Token B", "TKB");

    // Deploy DEX
    const DEX = await ethers.getContractFactory("DEX");
    dex = await DEX.deploy(tokenA.target, tokenB.target);

    // Owner approvals
    await tokenA.approve(dex.target, ethers.parseEther("1000000"));
    await tokenB.approve(dex.target, ethers.parseEther("1000000"));

    // Mint tokens to addr1 and addr2
    await tokenA.mint(addr1.address, ethers.parseEther("1000"));
    await tokenB.mint(addr1.address, ethers.parseEther("1000"));
    await tokenA.mint(addr2.address, ethers.parseEther("1000"));
    await tokenB.mint(addr2.address, ethers.parseEther("1000"));

    // addr1 approvals
    await tokenA.connect(addr1).approve(dex.target, ethers.parseEther("1000"));
    await tokenB.connect(addr1).approve(dex.target, ethers.parseEther("1000"));

    // addr2 approvals
    await tokenA.connect(addr2).approve(dex.target, ethers.parseEther("1000"));
    await tokenB.connect(addr2).approve(dex.target, ethers.parseEther("1000"));
  });

  /* ---------------------------------------------------------- */
  /*                  LIQUIDITY MANAGEMENT                      */
  /* ---------------------------------------------------------- */

  describe("Liquidity Management", function () {
    it("should allow initial liquidity provision", async function () {
      await dex.addLiquidity(
        ethers.parseEther("100"),
        ethers.parseEther("200")
      );

      const [rA, rB] = await dex.getReserves();
      expect(rA).to.equal(ethers.parseEther("100"));
      expect(rB).to.equal(ethers.parseEther("200"));
    });

    it("should mint correct LP tokens for first provider", async function () {
      await dex.addLiquidity(
        ethers.parseEther("100"),
        ethers.parseEther("100")
      );

      const totalLiquidity = await dex.totalLiquidity();
      expect(totalLiquidity).to.be.gt(0);
    });

    it("should allow liquidity addition from another user", async function () {
      await dex.addLiquidity(
        ethers.parseEther("100"),
        ethers.parseEther("100")
      );

      await dex.connect(addr1).addLiquidity(
        ethers.parseEther("10"),
        ethers.parseEther("10")
      );

      expect(await dex.totalLiquidity()).to.be.gt(0);
    });

    it("should allow partial liquidity removal", async function () {
      await dex.addLiquidity(
        ethers.parseEther("100"),
        ethers.parseEther("100")
      );

      const lp = await dex.liquidity(owner.address);
      await dex.removeLiquidity(lp / 2n);

      expect(await dex.liquidity(owner.address)).to.be.gt(0);
    });

    it("should revert on zero liquidity addition", async function () {
      await expect(dex.addLiquidity(0, 0)).to.be.revertedWith("Zero amount");
    });

    it("should revert when removing more liquidity than owned", async function () {
      await expect(dex.removeLiquidity(1)).to.be.revertedWith("Not enough LP");
    });
  });

  /* ---------------------------------------------------------- */
  /*                        TOKEN SWAPS                         */
  /* ---------------------------------------------------------- */

  describe("Token Swaps", function () {
    beforeEach(async function () {
      await dex.addLiquidity(
        ethers.parseEther("100"),
        ethers.parseEther("200")
      );
    });

    it("should swap token A for token B", async function () {
      await dex.connect(addr1).swapAForB(ethers.parseEther("10"));
      expect(await tokenB.balanceOf(addr1.address)).to.be.gt(
        ethers.parseEther("1000")
      );
    });

    it("should swap token B for token A", async function () {
      await dex.connect(addr1).swapBForA(ethers.parseEther("10"));
      expect(await tokenA.balanceOf(addr1.address)).to.be.gt(
        ethers.parseEther("1000")
      );
    });

    it("should revert on zero swap amount", async function () {
      await expect(dex.swapAForB(0)).to.be.revertedWith("Zero input");
    });

    it("should update reserves after swap", async function () {
      const [rA1, rB1] = await dex.getReserves();

      await dex.connect(addr1).swapAForB(ethers.parseEther("10"));

      const [rA2, rB2] = await dex.getReserves();
      expect(rA2).to.be.gt(rA1);
      expect(rB2).to.be.lt(rB1);
    });

    it("should increase k after swap due to fees", async function () {
      const [rA1, rB1] = await dex.getReserves();
      const k1 = rA1 * rB1;

      await dex.connect(addr1).swapAForB(ethers.parseEther("10"));

      const [rA2, rB2] = await dex.getReserves();
      const k2 = rA2 * rB2;

      expect(k2).to.be.gt(k1);
    });
  });

  /* ---------------------------------------------------------- */
  /*                     PRICE CALCULATION                      */
  /* ---------------------------------------------------------- */

  describe("Price Calculations", function () {
    it("should return correct initial price", async function () {
      await dex.addLiquidity(
        ethers.parseEther("100"),
        ethers.parseEther("200")
      );

      expect(await dex.getPrice()).to.equal(2n);
    });
  });

  /* ---------------------------------------------------------- */
  /*                          EVENTS                            */
  /* ---------------------------------------------------------- */

  describe("Events", function () {
    it("should emit LiquidityAdded event", async function () {
      await expect(
        dex.addLiquidity(
          ethers.parseEther("10"),
          ethers.parseEther("20")
        )
      ).to.emit(dex, "LiquidityAdded");
    });

    it("should emit Swap event", async function () {
      await dex.addLiquidity(
        ethers.parseEther("100"),
        ethers.parseEther("100")
      );

      await expect(
        dex.swapAForB(ethers.parseEther("1"))
      ).to.emit(dex, "Swap");
    });
  });

  /* ---------------------------------------------------------- */
  /*                    FEE DISTRIBUTION                        */
  /* ---------------------------------------------------------- */

  describe("Fee Distribution", function () {
    it("should accumulate fees for liquidity providers", async function () {
      await dex.addLiquidity(
        ethers.parseEther("100"),
        ethers.parseEther("100")
      );

      await dex.connect(addr1).swapAForB(ethers.parseEther("10"));

      const lp = await dex.liquidity(owner.address);
      const balBefore = await tokenA.balanceOf(owner.address);

      await dex.removeLiquidity(lp);

      const balAfter = await tokenA.balanceOf(owner.address);
      expect(balAfter).to.be.gt(balBefore);
    });

    it("should distribute fees proportionally to LP share", async function () {
      await dex.addLiquidity(
        ethers.parseEther("100"),
        ethers.parseEther("100")
      );

      await dex.connect(addr1).addLiquidity(
        ethers.parseEther("100"),
        ethers.parseEther("100")
      );

      await dex.connect(addr2).swapAForB(ethers.parseEther("10"));

      const lpOwner = await dex.liquidity(owner.address);
      const lpAddr1 = await dex.liquidity(addr1.address);

      expect(lpOwner).to.equal(lpAddr1);
    });
  });
  /* ---------------------------------------------------------- */
/*                   SWAP EDGE CASES                          */
/* ---------------------------------------------------------- */

describe("Swap Edge Cases", function () {

  it("should revert swap when no liquidity exists", async function () {
    await expect(
      dex.swapAForB(ethers.parseEther("1"))
    ).to.be.revertedWith("No liquidity");
  });

  it("should handle very large swaps with high price impact", async function () {
    await dex.addLiquidity(
      ethers.parseEther("100"),
      ethers.parseEther("100")
    );

    await dex.connect(addr1).swapAForB(
      ethers.parseEther("90")
    );

    const [rA, rB] = await dex.getReserves();
    expect(rA).to.be.gt(ethers.parseEther("100"));
    expect(rB).to.be.lt(ethers.parseEther("100"));
  });

  it("should handle multiple consecutive swaps correctly", async function () {
    await dex.addLiquidity(
      ethers.parseEther("100"),
      ethers.parseEther("100")
    );

    await dex.connect(addr1).swapAForB(ethers.parseEther("5"));
    await dex.connect(addr2).swapAForB(ethers.parseEther("5"));
    await dex.connect(addr1).swapAForB(ethers.parseEther("5"));

    const [rA, rB] = await dex.getReserves();
    expect(rA).to.be.gt(ethers.parseEther("100"));
    expect(rB).to.be.lt(ethers.parseEther("100"));
  });

  it("should never allow reserves to go negative", async function () {
    await dex.addLiquidity(
      ethers.parseEther("50"),
      ethers.parseEther("50")
    );

    const [rA, rB] = await dex.getReserves();
    expect(rA).to.be.gt(0);
    expect(rB).to.be.gt(0);
  });

});
/* ---------------------------------------------------------- */
/*               READ-ONLY & SAFETY TESTS                     */
/* ---------------------------------------------------------- */

describe("Read-only Safety", function () {

  it("should revert getPrice when reserves are zero", async function () {
    await expect(
      dex.getPrice()
    ).to.be.revertedWith("No liquidity");
  });

  it("should return zero reserves initially", async function () {
    const [rA, rB] = await dex.getReserves();
    expect(rA).to.equal(0);
    expect(rB).to.equal(0);
  });

});
/* ---------------------------------------------------------- */
/*                LIQUIDITY EDGE CASES                        */
/* ---------------------------------------------------------- */

describe("Liquidity Edge Cases", function () {

  it("should revert when removing zero liquidity", async function () {
    await dex.addLiquidity(
      ethers.parseEther("100"),
      ethers.parseEther("100")
    );

    await expect(
      dex.removeLiquidity(0)
    ).to.be.revertedWith("Zero liquidity");
  });

  it("should handle very small liquidity amounts", async function () {
    await dex.addLiquidity(1, 1);

    const [rA, rB] = await dex.getReserves();
    expect(rA).to.equal(1);
    expect(rB).to.equal(1);
  });

  it("should maintain price ratio on subsequent liquidity addition", async function () {
    await dex.addLiquidity(
      ethers.parseEther("100"),
      ethers.parseEther("200")
    );

    await dex.connect(addr1).addLiquidity(
      ethers.parseEther("10"),
      ethers.parseEther("20")
    );

    const price = await dex.getPrice();
    expect(price).to.equal(2n);
  });

});


});
