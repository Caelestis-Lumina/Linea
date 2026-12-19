param(
    [Parameter(Mandatory)][ValidatePattern('^[0-9]+\.[0-9]+\.[0-9]+(-[A-Za-z0-9.]+)?$')][string]$Version,
    [switch]$OfflineCache,
    [switch]$TestBuild
)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$work=Join-Path $root 'build\installer'
$downloads=Join-Path $work 'downloads'
$compiler=Join-Path $work 'compiler'
$lock=Get-Content -Raw -Encoding UTF8 -LiteralPath "$root\installer\sources.json" | ConvertFrom-Json
[void][IO.Directory]::CreateDirectory($downloads)

function Get-VerifiedSetupDependency([string]$Name,[string]$Publisher) {
    $target=Join-Path $downloads $Name
    $pin=$lock.$Name
    if(!(Test-Path -LiteralPath $target)){
        Invoke-WebRequest -UseBasicParsing -Uri $pin.url -OutFile $target -TimeoutSec 180
    }
    if((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -ne $pin.sha256){throw "Checksum mismatch: $Name"}
    $sig=Get-AuthenticodeSignature -LiteralPath $target
    if($sig.Status -ne 'Valid' -or !$sig.SignerCertificate.Subject.StartsWith("CN=$Publisher,")){throw "Unexpected publisher: $Name"}
    return $target
}

Push-Location -LiteralPath $root
try{
    & "$PSScriptRoot\build.ps1" -Mode Installer
    $setup=Get-VerifiedSetupDependency 'innosetup-6.7.4.exe' 'Pyrsys B.V.'
    [void](Get-VerifiedSetupDependency 'webview2setup.exe' 'Microsoft Corporation')
    if($OfflineCache){
        [void](Get-VerifiedSetupDependency 'vc_redist.x64.exe' 'Microsoft Corporation')
        [void](Get-VerifiedSetupDependency 'MicrosoftEdgeWebView2RuntimeInstallerX64.exe' 'Microsoft Corporation')
    }
    $iscc=Join-Path $compiler 'ISCC.exe'
    if(!(Test-Path -LiteralPath $iscc)){
        $opts=@('/PORTABLE=1','/CURRENTUSER','/VERYSILENT','/SP-','/SUPPRESSMSGBOXES','/NORESTART',('/DIR="'+$compiler+'"'))
        $proc=Start-Process -FilePath $setup -ArgumentList $opts -WindowStyle Hidden -Wait -PassThru
        if($proc.ExitCode -ne 0){throw "Inno Setup extraction failed: $($proc.ExitCode)"}
    }
    if((Get-FileHash -LiteralPath $iscc -Algorithm SHA256).Hash -ne 'F02FA0E5F237B47D7ED1EDAE9B991866EC94FE02AF61EB6A73E94F92FE8E0604'){
        throw 'Unexpected Inno Setup compiler. Check the local build cache.'
    }
    $opts=@('-B','scripts/build_installer.py','--version',$Version)
    if($TestBuild){$opts+='--test'}
    if($OfflineCache){$opts+='--offline'}
    & python @opts
    if($LASTEXITCODE -ne 0){throw 'Installer build failed.'}
}finally{Pop-Location}
