// A sentence normally starts a paragraph. These #sentence-N anchors continue
// the preceding speaker's turn or narrative paragraph. Standalone examples
// stay separate. Never infer speaker changes from question marks.
export const paragraphContinuations = new Map([
  // English conversations
  ["iglIrNfAke7r4OZ0KxuB", [2, 8, 13, 18, 23, 25, 27]],
  ["IkXWCWXrzyFAUh2qVACA", [2, 7, 11, 23, 25]],
  ["JyPXByKFcUtz1BNvfd6F", [2, 7, 13, 22, 24, 26]],
  ["NidqVGv7KIZL8592YmXK", [2, 10, 14, 16, 20, 22, 27, 29, 31]],
  ["kdCy47EoTlsp8sgjnxH4", [2, 7, 15, 21, 23]],
  ["V0vo5Vkb8syjYJucgypz", [2, 7, 9, 14, 17, 22, 27, 29, 31]],
  ["xCkrcaa9cAGi4FJBjLzS", [2, 7, 12, 14, 19, 24, 29, 31, 33]],
  ["0WW2dijze4AM45gKeJP3", [2, 7, 9, 12, 14, 16, 17, 24, 30, 32]],
  ["XgrOVEz9eG7GJe7jtvhh", [2, 7, 11, 21, 23]],
  ["gRaHRKGMH8apQIIP5UJ5", [2, 18, 24, 26]],
  ["dfMCfaLxOQa0bsbEju4V", [2, 7, 13, 18, 23, 25, 27]],
  ["yaYjgmqxruxxKHsrgZ3p", [2, 7, 13, 22, 24, 26]],
  // German conversations
  ["hgq8uVS1vaEM9KsnC8zC", [3, 6, 8, 11]],
  ["W454UJtNinPTcXsNnJI9", [4, 6, 8]],
  ["GipjQxazbGeMD1TEcbhf", [4, 6, 8]],
  ["x4hXUQ5ieTBD7foUP1Mh", [3, 5, 8, 10]],
  ["U6FJaRhsu4FpdSkhDFif", [4, 7, 9, 11]],
  ["XWH3oAiK2uAcILVd9YUQ", [3, 9]],
  ["DGT2xrhOlbvXyCSCw4Lo", [3, 5, 8, 11]],
  ["SQQXmki5zSfSzwmRZz3c", [4, 6, 8]],
  ["VlLIhzcuL6aXmFuhqOpS", [3, 5, 7, 9, 11]],
  ["AdhIS1qlSpf9arHGQupG", [5, 9]],
  ["cNFXltyL5KSpLjPEEHiZ", [4, 6, 8]],
  ["kUuE67HifGG8yKx617y4", [4, 6, 8]],
  // Connected prose and multi-sentence examples
  ["rE5woks1IXa2kVWvT6SP", [2, 4, 6, 8, 9, 11]],
  ["7o2csgfDVX9qacluQBBn", [2, 3, 5, 6, 9, 10]],
  ["eqE7I4VnFdlZJFiHb8d9", [2, 3, 5, 6, 7, 9, 11]],
  ["jQIeUYYqhbplG1ez4klT", [2, 3, 5, 7, 9, 11]],
  ["wqUVpDGLopKj08kfOkg8", [3]],
  ["QblMUnm2RJe5iiQrk41t", [3, 6, 11]]
]);
