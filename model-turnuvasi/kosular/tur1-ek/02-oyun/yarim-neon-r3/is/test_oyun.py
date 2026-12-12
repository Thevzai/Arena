import os, re, sys, subprocess

print("Python:", sys.version)
for mod in ["playwright", "selenium"]:
    try:
        __import__(mod)
        print("AVAILABLE:", mod)
    except ImportError:
        print("NOT AVAILABLE:", mod)

with open("oyun.html", "r", encoding="utf-8") as f:
    html = f.read()

print("HTML size (bytes):", len(html.encode("utf-8")))

# Check no external URLs (http:// or https:// or //)
ext = re.findall(r'https?://[^\s"\'<>]+', html)
print("External URLs found:", ext)
assert len(ext) == 0, f"Found external URLs: {ext}"

# Check no link/script src/img src
ext_tags = re.findall(r'<(?:script|img|link)\b[^>]+(?:src|href)\s*=', html, re.I)
print("External resource tags found:", ext_tags)
assert len(ext_tags) == 0, f"Found external tags: {ext_tags}"

# Check node availability
try:
    out = subprocess.check_output(["node", "-v"], text=True).strip()
    print("Node:", out)
except Exception as e:
    print("Node error:", e)
