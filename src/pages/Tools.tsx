import FileCheck from "../components/tools/FileCheck";
import Images from "../components/tools/Images";
import Passwords from "../components/tools/Passwords";
import Qr from "../components/tools/Qr";

export default function Tools() {
  return (
    <>
      <p className="muted">everything here works offline, your files never leave this pc. for units and math, press ctrl k and type something like 5 km to mi</p>
      <Images />
      <Passwords />
      <Qr />
      <FileCheck />
    </>
  );
}
