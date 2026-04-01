param(
  [int]$Port = 8000
)

python -m http.server $Port
