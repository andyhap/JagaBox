{ pkgs ? import <nixpkgs> { } }:

let
  # Keep in sync with bun-version in .github/workflows/ci.yml.
  bunVersion = "1.4.3";
  sources = {
    x86_64-linux = { asset = "linux-x64"; hash = "sha256-PnMFKNiXdfA/h/BcBnh8TfQJnQo38/JS57gpyyOBbhg="; };
    aarch64-linux = { asset = "linux-aarch64"; hash = "sha256-76mBPaXtckI7+Ef5FujSxHwNd2rdlyNUAmp14Q2pqiE="; };
    aarch64-darwin = { asset = "darwin-aarch64"; hash = "sha256-gK/UwGm0am+o8+xSC+vHUKeEPkqNW5WD0prUNsAKNAM="; };
    x86_64-darwin = { asset = "darwin-x64"; hash = "sha256-YmYOZDjrhyJ4h3rMp34RUtXQMTJN82jUqBtCghFInS0="; };
  };
  src = sources.${pkgs.stdenv.hostPlatform.system};

  bun = pkgs.bun.overrideAttrs (_: {
    version = bunVersion;
    src = pkgs.fetchurl {
      url = "https://github.com/oven-sh/bun/releases/download/bun-v${bunVersion}/bun-${src.asset}.zip";
      inherit (src) hash;
    };
  });
in
pkgs.mkShell {
  packages = [ bun pkgs.openssl ];

  # Prisma ships no prebuilt engines for NixOS, so use the nixpkgs build.
  # nixpkgs may lag behind the prisma version in apps/api/package.json.
  PRISMA_SCHEMA_ENGINE_BINARY = "${pkgs.prisma-engines_7}/bin/schema-engine";
  PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING = "1";
}
