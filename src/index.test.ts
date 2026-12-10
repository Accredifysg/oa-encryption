import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it, test } from "node:test";
import {
  decodeDocument,
  decryptString,
  ENCRYPTION_PARAMETERS,
  encodeDocument,
  encryptString,
  type IEncryptionResults,
} from "./index.ts";

const sample = JSON.parse(readFileSync("test/fixture/sample.json", "utf8"));

const base64Regex = /^(?:[a-zA-Z0-9+/]{4})*(?:|(?:[a-zA-Z0-9+/]{3}=)|(?:[a-zA-Z0-9+/]{2}==)|(?:[a-zA-Z0-9+/]{1}===))$/;
const encryptionKeyRegex = new RegExp(`^[0-9a-f]{${ENCRYPTION_PARAMETERS.keyLength / 4}}$`);

const assertEncryptionResults = (results: IEncryptionResults) => {
  assert.deepEqual(Object.keys(results).sort(), ["cipherText", "iv", "key", "tag", "type"]);
  assert.match(results.cipherText, base64Regex);
  assert.match(results.iv, base64Regex);
  assert.match(results.tag, base64Regex);
  assert.match(results.key, encryptionKeyRegex);
  assert.equal(results.type, ENCRYPTION_PARAMETERS.version);
};

describe("storage/crypto", () => {
  it("should encrypt and decrypt unicode symbols correctly", () => {
    const originalObject = JSON.stringify({ data: "Rating(≤ 25kg)" });
    const enc = encryptString(originalObject);
    const dec = decryptString(enc);
    assert.equal(dec, originalObject);
  });

  it("should encrypt and decrypt larger documents", () => {
    const originalObject = JSON.stringify(sample);
    const enc = encryptString(originalObject);
    const dec = decryptString(enc);
    assert.equal(dec, originalObject);
  });

  describe("encryptString", () => {
    test("should have the right keys and values when no key passed", () => {
      assertEncryptionResults(encryptString("hello world"));
    });
    test("should have the right keys and values when key is passed", () => {
      const encryptionKey = "35fb46ca758889669f38c83d2f159b0f5a320b5a97387a9eaecb5652d15e0e3d";
      const encryptionResults = encryptString("hello world", encryptionKey);
      assertEncryptionResults(encryptionResults);
      assert.equal(encryptionResults.key, encryptionKey);
    });
    test("should throw error if input is not a string", () => {
      const expected = { message: "encryptString only accepts strings" };
      // @ts-expect-error because we're explicitly testing failure mode
      assert.throws(() => encryptString({}), expected);
      // @ts-expect-error because we're explicitly testing failure mode
      assert.throws(() => encryptString(2), expected);
    });
  });

  describe("decryptString", () => {
    test("can decrypt", () => {
      const encryptionResults = encryptString("hello world");
      assert.equal(decryptString(encryptionResults), "hello world");
    });

    test("can decrypt when encryption key is passed", () => {
      const encryptionKey = "35fb46ca758889669f38c83d2f159b0f5a320b5a97387a9eaecb5652d15e0e3d";
      const encryptionResults = encryptString("hello world", encryptionKey);
      assert.equal(decryptString(encryptionResults), "hello world");
    });
  });

  describe("encodeDocument & decodeDocument", () => {
    it("should do the reverse of each other", () => {
      const input = "hello";
      const encoded = encodeDocument(input);
      const decoded = decodeDocument(encoded);
      assert.equal(decoded, input);
    });

    it("should work for unicode text", () => {
      const input = "🦄😱|certificate|证书|sijil|प्रमाणपत्र";
      const encoded = encodeDocument(input);
      const decoded = decodeDocument(encoded);
      assert.equal(decoded, input);
    });

    it("encodeDocument should return url safe characters only", () => {
      const input = "🦄😱|certificate|证书|sijil|प्रमाणपत्र";
      const encoded = encodeDocument(input);
      assert.equal(encodeURI(encoded), encoded);
    });
  });
});
