module.exports = {
  version: "5.0",
  title: "Package Cooldown Smoke Test",
  description: "Smoke-test launcher for Pinokio's npm and uv package cooldown policy.",
  menu: async (kernel, info) => {
    const installed = info.exists("app/.pinokio-installed.json")

    if (!installed) {
      return [{
        icon: "fa-solid fa-plug",
        text: "Install",
        href: "install.json",
      }, {
        icon: "fa-solid fa-book",
        text: "README",
        href: "README.md?raw=true",
      }]
    }

    return [{
      icon: "fa-solid fa-hourglass-half",
      text: "Default Checks",
      href: "start.json",
    }, {
      icon: "fa-brands fa-npm",
      text: "Default npm Fallback Proof",
      href: "default-proof-npm.json",
    }, {
      icon: "fa-brands fa-python",
      text: "Default uv Fallback Proof",
      href: "default-proof-uv.json",
    }, {
      icon: "fa-solid fa-triangle-exclamation",
      text: "Strict Checks",
      href: "strict-checks.json",
    }, {
      icon: "fa-brands fa-npm",
      text: "Strict npm Install",
      href: "strict-install-npm.json",
    }, {
      icon: "fa-solid fa-terminal",
      text: "Strict npx Run",
      href: "strict-run-npx.json",
    }, {
      icon: "fa-brands fa-python",
      text: "Strict uv Install",
      href: "strict-install-uv.json",
    }, {
      icon: "fa-solid fa-wand-magic-sparkles",
      text: "Strict uvx Run",
      href: "strict-run-uvx.json",
    }, {
      icon: "fa-solid fa-toggle-off",
      text: "Off Checks",
      href: "off-checks.json",
    }, {
      icon: "fa-brands fa-npm",
      text: "Off npm Install",
      href: "off-install-npm.json",
    }, {
      icon: "fa-solid fa-terminal",
      text: "Off npx Run",
      href: "off-run-npx.json",
    }, {
      icon: "fa-brands fa-python",
      text: "Off uv Install",
      href: "off-install-uv.json",
    }, {
      icon: "fa-solid fa-wand-magic-sparkles",
      text: "Off uvx Run",
      href: "off-run-uvx.json",
    }, {
      icon: "fa-solid fa-rotate",
      text: "Update",
      href: "update.json",
    }, {
      icon: "fa-regular fa-circle-xmark",
      text: "Reset",
      href: "reset.json",
    }, {
      icon: "fa-solid fa-book",
      text: "README",
      href: "README.md?raw=true",
    }]
  }
}
