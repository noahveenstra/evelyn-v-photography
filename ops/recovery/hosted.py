"""Capture or verify the hosted database and object snapshot using AWS CLI and Wrangler."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import urlsplit


BINDINGS = ("ORIGINALS", "STAGING", "DERIVATIVES")
HTTP_FIELDS = (
    "CacheControl", "ContentDisposition", "ContentEncoding", "ContentLanguage",
    "ContentType", "Expires", "ExpiresString", "Metadata",
)


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def aws(endpoint, *args):
    # A failed CLI response can contain an object name. Keep it out of Actions logs.
    result = subprocess.run(
        ["aws", "--no-cli-pager", "--output", "json", "--endpoint-url", endpoint, "s3api", *args],
        capture_output=True,
        check=False,
    )
    if result.returncode:
        raise RuntimeError(f"R2 {args[0]} failed. Check credentials, object changes and connectivity.")
    return json.loads(result.stdout)


def bucket_contents(endpoint, bucket):
    items = aws(endpoint, "list-objects-v2", "--bucket", bucket).get("Contents", [])
    return sorted((item["Key"], item["Size"], item["ETag"]) for item in items)


def database_exports(config, output):
    for scope in ("cms", "crm"):
        result = subprocess.run(
            ["npx", "--no-install", "wrangler", "d1", "export", scope.upper()+"_DB",
             "--env", "production", "--config", config, "--remote", "--skip-confirmation",
             "--output", str(output/f"{scope}.sql")],
            capture_output=True,
            check=False,
        )
        if result.returncode:
            raise RuntimeError(f"D1 {scope} export failed. Check target configuration and token access.")


def capture(config, directory):
    endpoint = os.environ.get("EVP_R2_ENDPOINT", "")
    parts = urlsplit(endpoint)
    if not re.fullmatch(r"https://[a-fA-F0-9]{32}\.r2\.cloudflarestorage\.com", endpoint):
        raise ValueError("Set EVP_R2_ENDPOINT to the Cloudflare account's HTTPS S3 endpoint.")
    target = json.loads(Path(config).read_text())["env"]["production"]
    account = json.loads(Path(config).read_text()).get("account_id")
    if parts.hostname.split(".")[0] != account.lower():
        raise ValueError("The backup endpoint and D1 account must match.")
    buckets = {item["binding"]: item["bucket_name"] for item in target["r2_buckets"]}
    if buckets != {name: "evp-production-" + name.lower() for name in BINDINGS}:
        raise ValueError("Expected the three private production buckets.")
    directory.mkdir(mode=0o700)
    (directory/"objects").mkdir()
    database_exports(config, directory)
    listings = {name: bucket_contents(endpoint, bucket) for name, bucket in buckets.items()}
    manifest = {"version": 1, "databases": {}, "objects": []}
    for name, objects in listings.items():
        for key, size, etag in objects:
            file = "objects/" + str(len(manifest["objects"]))
            local = directory/file
            metadata = aws(endpoint, "get-object", "--bucket", buckets[name], "--key="+key,
                           "--if-match", etag, str(local))
            if metadata["ETag"] != etag or local.stat().st_size != size:
                raise RuntimeError("An object changed during the snapshot.")
            manifest["objects"].append({
                "binding": name, "key": key, "file": file, "bytes": size, "sha256": digest(local),
                "metadata": {field: metadata[field] for field in HTTP_FIELDS if field in metadata},
            })
    for name, before in listings.items():
        if before != bucket_contents(endpoint, buckets[name]):
            raise RuntimeError("An R2 listing changed during the snapshot.")
    review = directory/"database-review"
    review.mkdir()
    database_exports(config, review)
    for scope in ("cms", "crm"):
        file = f"{scope}.sql"
        expected = digest(directory/file)
        if expected != digest(review/file):
            raise RuntimeError("A database changed during the snapshot. Retry when writes are quiet.")
        manifest["databases"][file] = expected
        (review/file).unlink()
    review.rmdir()
    (directory/"manifest.json").write_text(json.dumps(manifest, ensure_ascii=True))
    verify(directory)


def verify(directory):
    manifest = json.loads((directory/"manifest.json").read_text())
    if manifest["version"] != 1 or set(manifest["databases"]) != {"cms.sql", "crm.sql"}:
        raise RuntimeError("Unexpected checkpoint manifest.")
    for file, expected in manifest["databases"].items():
        path = directory/file
        if path.is_symlink() or path.stat().st_size == 0 or digest(path) != expected:
            raise RuntimeError("A database export is missing or has an incorrect checksum.")
    seen = set()
    for index, obj in enumerate(manifest["objects"]):
        identity = (obj["binding"], obj["key"])
        if obj["binding"] not in BINDINGS or obj["file"] != f"objects/{index}" or identity in seen:
            raise RuntimeError("Invalid or duplicate object in checkpoint.")
        seen.add(identity)
        path = directory/obj["file"]
        if path.is_symlink() or path.stat().st_size != obj["bytes"] or digest(path) != obj["sha256"]:
            raise RuntimeError("An object's size or checksum does not match its manifest.")
    print(f"Verified two SQL dumps and {len(seen)} media objects.")


if __name__ == "__main__":
    try:
        if len(sys.argv) == 4 and sys.argv[1] == "capture":
            capture(sys.argv[2], Path(sys.argv[3]))
        elif len(sys.argv) == 3 and sys.argv[1] == "verify":
            verify(Path(sys.argv[2]))
        else:
            raise ValueError("Use capture <wrangler-config> <fresh-directory> or verify <directory>.")
    except Exception as error:
        # Known errors above omit customer data, and unexpected CLI or file errors stay private.
        print(str(error) if type(error) in (RuntimeError, ValueError) else "Checkpoint operation failed.", file=sys.stderr)
        sys.exit(1)
