import argparse
from pathlib import Path

from pypdf import PdfReader


def main():
    parser = argparse.ArgumentParser(description="Extract text from a PDF into a UTF-8 text file")
    parser.add_argument("input")
    parser.add_argument("output")
    parser.add_argument("--max-pages", type=int, default=0)
    args = parser.parse_args()

    input_path = Path(args.input)
    output_path = Path(args.output)
    reader = PdfReader(str(input_path))
    page_count = len(reader.pages)
    max_pages = args.max_pages or page_count
    max_pages = min(max_pages, page_count)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8", newline="\n") as handle:
      handle.write(f"# source={input_path}\n")
      handle.write(f"# pages={page_count}\n")
      handle.write(f"# extracted_pages={max_pages}\n\n")

      for index in range(max_pages):
          text = reader.pages[index].extract_text() or ""
          handle.write(f"\n===== PAGE {index + 1} =====\n")
          handle.write(text)
          handle.write("\n")

    print(f"extract ok: {max_pages}/{page_count} pages -> {output_path}")


if __name__ == "__main__":
    main()
