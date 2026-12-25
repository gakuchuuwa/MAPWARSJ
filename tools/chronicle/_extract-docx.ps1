param([Parameter(Mandatory=$true)][string]$DocxPath)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$z = [IO.Compression.ZipFile]::OpenRead($DocxPath)
try {
  $e = $z.Entries | Where-Object { $_.FullName -eq 'word/document.xml' } | Select-Object -First 1
  if (-not $e) { throw "no document.xml" }
  $sr = New-Object IO.StreamReader($e.Open())
  $xml = $sr.ReadToEnd()
  $sr.Close()
  $text = [regex]::Replace($xml, '<w:tab[^/]*/>', "`t")
  $text = [regex]::Replace($text, '</w:p>', "`n")
  $text = [regex]::Replace($text, '<[^>]+>', '')
  $text = [System.Net.WebUtility]::HtmlDecode($text)
  [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
  $text
} finally {
  $z.Dispose()
}
