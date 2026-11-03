// The browser bundle has the same API as the main entry but ships no types.
declare module "mammoth/mammoth.browser" {
  import mammoth from "mammoth";
  export default mammoth;
}
