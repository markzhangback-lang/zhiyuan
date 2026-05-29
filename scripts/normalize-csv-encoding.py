import argparse
from pathlib import Path


ENCODINGS = ("utf-8-sig", "gb18030", "gbk", "utf-16")


def read_text(path: Path):
    raw = path.read_bytes()
    last_error = None
    for encoding in ENCODINGS:
        try:
            return raw.decode(encoding), encoding
        except UnicodeDecodeError as exc:
            last_error = exc
    raise UnicodeDecodeError("unknown", raw, 0, 1, f"无法识别编码: {last_error}")


def main():
    parser = argparse.ArgumentParser(description="Normalize CSV encoding to UTF-8")
    parser.add_argument("input")
    parser.add_argument("output")
    args = parser.parse_args()

    input_path = Path(args.input)
    output_path = Path(args.output)
    text, encoding = read_text(input_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(text, encoding="utf-8", newline="")
    print(f"normalize ok: {input_path} ({encoding}) -> {output_path}")


if __name__ == "__main__":
    main()
