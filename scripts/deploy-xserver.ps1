param(
  [string]$KeySrc = "$env:USERPROFILE\.grok\agent-host-daemon\cursor_agent_stores\u317137523\files\xserver\ninsougaku_xserver_rsa2048"
)

$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..')

Set-Location $root
npx vite build | Out-Host

$key = Join-Path $env:TEMP "kaigimatomeru-deploy-$([Guid]::NewGuid().ToString('N')).key"
Copy-Item $KeySrc $key -Force
icacls $key /inheritance:r | Out-Null
icacls $key /grant:r "${env:USERNAME}:(R)" | Out-Null

$remote = 'xs519923@xs519923.xsrv.jp:/home/xs519923/xs519923.xsrv.jp/public_html/kaigimatomeru'
$dist = Join-Path $root 'dist'
scp -i $key -P 10022 -o BatchMode=yes -r (Join-Path $dist '*') "${remote}/"
scp -i $key -P 10022 -o BatchMode=yes (Join-Path $root 'xserver\htaccess.gate') "${remote}/.htaccess"

ssh -i $key -p 10022 -o BatchMode=yes xs519923@xs519923.xsrv.jp "chmod 755 /home/xs519923/xs519923.xsrv.jp/public_html/kaigimatomeru/assets /home/xs519923/xs519923.xsrv.jp/public_html/kaigimatomeru/icons; find /home/xs519923/xs519923.xsrv.jp/public_html/kaigimatomeru/assets -type f -exec chmod 644 {} \;; find /home/xs519923/xs519923.xsrv.jp/public_html/kaigimatomeru/icons -type f -exec chmod 644 {} \;; ls -ld /home/xs519923/xs519923.xsrv.jp/public_html/kaigimatomeru/assets"
Remove-Item -Force $key -ErrorAction SilentlyContinue
Write-Host 'Deploy done.'