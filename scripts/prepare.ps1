param([Parameter(Mandatory)][string]$Target)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$version='1.0.4402.50'
$archive=Join-Path $root 'build\downloads\webview2.zip'
$hash='CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B'
$entries=[ordered]@{
 'lib/net462/Microsoft.Web.WebView2.Core.dll'='E0D7CE1A7CD11F5BA3CA15986EEF8FEE405B40B72AA69D0FA98030BAA910B9E7'
 'lib/net462/Microsoft.Web.WebView2.WinForms.dll'='8427511721A4CB7ADA8D0E4466A46EF34106A20F9DFDF51F3FF0B12D969EC494'
 'runtimes/win-x64/native/WebView2Loader.dll'='AAB9CEDC175F7C4173A864E4D8B5708CCDE7A2BD5FD07EA7365E85944E6AAFF3'
 'LICENSE.txt'='0AF8F1B807512AAE39C2AC1AA4D0CAE65CABECB6FD554B8439A5162A0D6ECA55'
 'NOTICE.txt'='106423785C5B7EBA0A8E61D1837F2132E9C828E20AD530F565D981C1DF60DD90'
}
function Test-SdkFile($path,$expected) {
    (Test-Path -LiteralPath $path -PathType Leaf) -and ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -eq $expected)
}
$zip=$null
try {
    foreach($key in $entries.Keys) {
        $file=[IO.Path]::GetFileName($key)
        $dest=Join-Path $Target $file
        if(Test-SdkFile $dest $entries[$key]){continue}
        $existing=Join-Path $root "dist\Linea\$file"
        if(Test-SdkFile $existing $entries[$key]){
            Copy-Item -LiteralPath $existing -Destination $dest -Force
            continue
        }
        if(!$zip){
            if(!(Test-SdkFile $archive $hash)){
                [void][IO.Directory]::CreateDirectory((Split-Path -Parent $archive))
                [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
                Invoke-WebRequest -UseBasicParsing -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $archive -TimeoutSec 60
                if(!(Test-SdkFile $archive $hash)){throw 'WebView2 package hash mismatch.'}
            }
            Add-Type -AssemblyName System.IO.Compression.FileSystem
            $zip=[IO.Compression.ZipFile]::OpenRead($archive)
        }
        [IO.Compression.ZipFileExtensions]::ExtractToFile($zip.GetEntry($key),$dest,$true)
        if(!(Test-SdkFile $dest $entries[$key])){throw "WebView2 dependency mismatch: $file"}
    }
} finally {if($zip){$zip.Dispose()}}
