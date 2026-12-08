/** What the common stop codes usually point to. A hint, not a diagnosis. */
const CODES: Record<number, [string, string]> = {
  0x0a: ["IRQL_NOT_LESS_OR_EQUAL", "usually a driver, sometimes bad memory"],
  0x1a: ["MEMORY_MANAGEMENT", "often memory: test your RAM and turn off overclocks"],
  0x1e: ["KMODE_EXCEPTION_NOT_HANDLED", "usually a driver"],
  0x3b: ["SYSTEM_SERVICE_EXCEPTION", "usually a driver or damaged system files"],
  0x50: ["PAGE_FAULT_IN_NONPAGED_AREA", "bad memory or a driver"],
  0x7e: ["SYSTEM_THREAD_EXCEPTION_NOT_HANDLED", "usually a driver"],
  0x7f: ["UNEXPECTED_KERNEL_MODE_TRAP", "often hardware: overclocks, heat or memory"],
  0x9f: ["DRIVER_POWER_STATE_FAILURE", "a driver that didn't cope with sleep or wake"],
  0xc2: ["BAD_POOL_CALLER", "usually a driver"],
  0xd1: ["DRIVER_IRQL_NOT_LESS_OR_EQUAL", "a driver, often network or audio"],
  0xef: ["CRITICAL_PROCESS_DIED", "a core part of windows stopped: check the drive and system files"],
  0x101: ["CLOCK_WATCHDOG_TIMEOUT", "a processor core stopped responding: turn off overclocks and update the BIOS"],
  0x116: ["VIDEO_TDR_FAILURE", "the graphics card or its driver stopped responding"],
  0x124: ["WHEA_UNCORRECTABLE_ERROR", "hardware error: overclocks, heat, power or a failing part"],
  0x133: ["DPC_WATCHDOG_VIOLATION", "a driver took too long, often storage or network"],
  0x139: ["KERNEL_SECURITY_CHECK_FAILURE", "a driver or bad memory"],
  0x154: ["UNEXPECTED_STORE_EXCEPTION", "often a failing or loose drive"],
};

export function explain(code: number): { name: string; hint: string } {
  const [name, hint] = CODES[code] ?? [`stop code 0x${code.toString(16)}`, "not a common one, search the code online"];
  return { name, hint };
}
