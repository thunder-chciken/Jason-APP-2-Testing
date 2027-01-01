import { EstimateApp } from "@/components/estimate-app";
import { PasscodeScreen } from "@/components/passcode-screen";
import { isLoggedIn } from "@/lib/auth";

export default async function Page() {
  return (await isLoggedIn()) ? <EstimateApp /> : <PasscodeScreen />;
}
