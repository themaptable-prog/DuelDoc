/*! Bundled and transformed for Dual Doc. ZXing JS 0.23.0, Copyright ZXing authors and ZXing JS contributors, Apache 2.0. See ZXING-LICENSE.txt. */
(() => {
  // ../tools/node_modules/@zxing/library/esm/core/BarcodeFormat.js
  var BarcodeFormat;
  (function(BarcodeFormat2) {
    BarcodeFormat2[BarcodeFormat2.AZTEC = 0] = "AZTEC", BarcodeFormat2[BarcodeFormat2.CODABAR = 1] = "CODABAR", BarcodeFormat2[BarcodeFormat2.CODE_39 = 2] = "CODE_39", BarcodeFormat2[BarcodeFormat2.CODE_93 = 3] = "CODE_93", BarcodeFormat2[BarcodeFormat2.CODE_128 = 4] = "CODE_128", BarcodeFormat2[BarcodeFormat2.DATA_MATRIX = 5] = "DATA_MATRIX", BarcodeFormat2[BarcodeFormat2.EAN_8 = 6] = "EAN_8", BarcodeFormat2[BarcodeFormat2.EAN_13 = 7] = "EAN_13", BarcodeFormat2[BarcodeFormat2.ITF = 8] = "ITF", BarcodeFormat2[BarcodeFormat2.MAXICODE = 9] = "MAXICODE", BarcodeFormat2[BarcodeFormat2.PDF_417 = 10] = "PDF_417", BarcodeFormat2[BarcodeFormat2.QR_CODE = 11] = "QR_CODE", BarcodeFormat2[BarcodeFormat2.RSS_14 = 12] = "RSS_14", BarcodeFormat2[BarcodeFormat2.RSS_EXPANDED = 13] = "RSS_EXPANDED", BarcodeFormat2[BarcodeFormat2.UPC_A = 14] = "UPC_A", BarcodeFormat2[BarcodeFormat2.UPC_E = 15] = "UPC_E", BarcodeFormat2[BarcodeFormat2.UPC_EAN_EXTENSION = 16] = "UPC_EAN_EXTENSION", BarcodeFormat2[BarcodeFormat2.MICRO_QR_CODE = 17] = "MICRO_QR_CODE";
  })(BarcodeFormat || (BarcodeFormat = {}));
  var BarcodeFormat_default = BarcodeFormat;

  // ../tools/node_modules/@zxing/library/esm/core/DecodeHintType.js
  var DecodeHintType;
  (function(DecodeHintType2) {
    DecodeHintType2[DecodeHintType2.OTHER = 0] = "OTHER", DecodeHintType2[DecodeHintType2.PURE_BARCODE = 1] = "PURE_BARCODE", DecodeHintType2[DecodeHintType2.POSSIBLE_FORMATS = 2] = "POSSIBLE_FORMATS", DecodeHintType2[DecodeHintType2.TRY_HARDER = 3] = "TRY_HARDER", DecodeHintType2[DecodeHintType2.CHARACTER_SET = 4] = "CHARACTER_SET", DecodeHintType2[DecodeHintType2.ALLOWED_LENGTHS = 5] = "ALLOWED_LENGTHS", DecodeHintType2[DecodeHintType2.ASSUME_CODE_39_CHECK_DIGIT = 6] = "ASSUME_CODE_39_CHECK_DIGIT", DecodeHintType2[DecodeHintType2.ENABLE_CODE_39_EXTENDED_MODE = 7] = "ENABLE_CODE_39_EXTENDED_MODE", DecodeHintType2[DecodeHintType2.ASSUME_GS1 = 8] = "ASSUME_GS1", DecodeHintType2[DecodeHintType2.RETURN_CODABAR_START_END = 9] = "RETURN_CODABAR_START_END", DecodeHintType2[DecodeHintType2.NEED_RESULT_POINT_CALLBACK = 10] = "NEED_RESULT_POINT_CALLBACK", DecodeHintType2[DecodeHintType2.ALLOWED_EAN_EXTENSIONS = 11] = "ALLOWED_EAN_EXTENSIONS";
  })(DecodeHintType || (DecodeHintType = {}));
  var DecodeHintType_default = DecodeHintType;

  // ../tools/node_modules/@zxing/library/esm/core/util/System.js
  var System = (
    /** @class */
    (function() {
      function System2() {
      }
      return System2.arraycopy = function(src, srcPos, dest, destPos, length) {
        if (src === dest && srcPos < destPos)
          for (destPos += length - 1, srcPos += length - 1; length--; )
            dest[destPos--] = src[srcPos--];
        else
          for (; length--; )
            dest[destPos++] = src[srcPos++];
      }, System2.currentTimeMillis = function() {
        return Date.now();
      }, System2;
    })()
  ), System_default = System;

  // ../tools/node_modules/@zxing/library/esm/core/Result.js
  var Result = (
    /** @class */
    (function() {
      function Result2(text, rawBytes, numBits, resultPoints, format, timestamp) {
        numBits === void 0 && (numBits = rawBytes == null ? 0 : 8 * rawBytes.length), timestamp === void 0 && (timestamp = System_default.currentTimeMillis()), this.text = text, this.rawBytes = rawBytes, this.numBits = numBits, this.resultPoints = resultPoints, this.format = format, this.timestamp = timestamp, this.text = text, this.rawBytes = rawBytes, numBits == null ? this.numBits = rawBytes == null ? 0 : 8 * rawBytes.length : this.numBits = numBits, this.resultPoints = resultPoints, this.format = format, this.resultMetadata = null, timestamp == null ? this.timestamp = System_default.currentTimeMillis() : this.timestamp = timestamp;
      }
      return Result2.prototype.getText = function() {
        return this.text;
      }, Result2.prototype.getRawBytes = function() {
        return this.rawBytes;
      }, Result2.prototype.getNumBits = function() {
        return this.numBits;
      }, Result2.prototype.getResultPoints = function() {
        return this.resultPoints;
      }, Result2.prototype.getBarcodeFormat = function() {
        return this.format;
      }, Result2.prototype.getResultMetadata = function() {
        return this.resultMetadata;
      }, Result2.prototype.putMetadata = function(type, value) {
        this.resultMetadata === null && (this.resultMetadata = /* @__PURE__ */ new Map()), this.resultMetadata.set(type, value);
      }, Result2.prototype.putAllMetadata = function(metadata) {
        metadata !== null && (this.resultMetadata === null ? this.resultMetadata = metadata : this.resultMetadata = new Map(metadata));
      }, Result2.prototype.addResultPoints = function(newPoints) {
        var oldPoints = this.resultPoints;
        if (oldPoints === null)
          this.resultPoints = newPoints;
        else if (newPoints !== null && newPoints.length > 0) {
          var allPoints = new Array(oldPoints.length + newPoints.length);
          System_default.arraycopy(oldPoints, 0, allPoints, 0, oldPoints.length), System_default.arraycopy(newPoints, 0, allPoints, oldPoints.length, newPoints.length), this.resultPoints = allPoints;
        }
      }, Result2.prototype.getTimestamp = function() {
        return this.timestamp;
      }, Result2.prototype.toString = function() {
        return this.text;
      }, Result2;
    })()
  ), Result_default = Result;

  // ../tools/node_modules/ts-custom-error/dist/custom-error.mjs
  function fixProto(target, prototype) {
    var setPrototypeOf = Object.setPrototypeOf;
    setPrototypeOf ? setPrototypeOf(target, prototype) : target.__proto__ = prototype;
  }
  function fixStack(target, fn) {
    fn === void 0 && (fn = target.constructor);
    var captureStackTrace = Error.captureStackTrace;
    captureStackTrace && captureStackTrace(target, fn);
  }
  var __extends = /* @__PURE__ */ (function() {
    var _extendStatics = function(d, b) {
      return _extendStatics = Object.setPrototypeOf || {
        __proto__: []
      } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2)
          Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, _extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null) throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      _extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), CustomError = (function(_super) {
    __extends(CustomError2, _super);
    function CustomError2(message, options) {
      var _newTarget = this.constructor, _this = _super.call(this, message, options) || this;
      return Object.defineProperty(_this, "name", {
        value: _newTarget.name,
        enumerable: !1,
        configurable: !0
      }), fixProto(_this, _newTarget.prototype), fixStack(_this), _this;
    }
    return CustomError2;
  })(Error);

  // ../tools/node_modules/@zxing/library/esm/core/Exception.js
  var __extends2 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), Exception = (
    /** @class */
    (function(_super) {
      __extends2(Exception2, _super);
      function Exception2(message) {
        message === void 0 && (message = void 0);
        var _this = _super.call(this, message) || this;
        return _this.message = message, _this;
      }
      return Exception2.prototype.getKind = function() {
        var ex = this.constructor;
        return ex.kind;
      }, Exception2.kind = "Exception", Exception2;
    })(CustomError)
  ), Exception_default = Exception;

  // ../tools/node_modules/@zxing/library/esm/core/IllegalArgumentException.js
  var __extends3 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), IllegalArgumentException = (
    /** @class */
    (function(_super) {
      __extends3(IllegalArgumentException2, _super);
      function IllegalArgumentException2() {
        return _super !== null && _super.apply(this, arguments) || this;
      }
      return IllegalArgumentException2.kind = "IllegalArgumentException", IllegalArgumentException2;
    })(Exception_default)
  ), IllegalArgumentException_default = IllegalArgumentException;

  // ../tools/node_modules/@zxing/library/esm/core/IndexOutOfBoundsException.js
  var __extends4 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), IndexOutOfBoundsException = (
    /** @class */
    (function(_super) {
      __extends4(IndexOutOfBoundsException2, _super);
      function IndexOutOfBoundsException2() {
        return _super !== null && _super.apply(this, arguments) || this;
      }
      return IndexOutOfBoundsException2.kind = "IndexOutOfBoundsException", IndexOutOfBoundsException2;
    })(Exception_default)
  ), IndexOutOfBoundsException_default = IndexOutOfBoundsException;

  // ../tools/node_modules/@zxing/library/esm/core/ArrayIndexOutOfBoundsException.js
  var __extends5 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), ArrayIndexOutOfBoundsException = (
    /** @class */
    (function(_super) {
      __extends5(ArrayIndexOutOfBoundsException2, _super);
      function ArrayIndexOutOfBoundsException2(index, message) {
        index === void 0 && (index = void 0), message === void 0 && (message = void 0);
        var _this = _super.call(this, message) || this;
        return _this.index = index, _this.message = message, _this;
      }
      return ArrayIndexOutOfBoundsException2.kind = "ArrayIndexOutOfBoundsException", ArrayIndexOutOfBoundsException2;
    })(IndexOutOfBoundsException_default)
  ), ArrayIndexOutOfBoundsException_default = ArrayIndexOutOfBoundsException;

  // ../tools/node_modules/@zxing/library/esm/core/util/Arrays.js
  var __values = function(o) {
    var s = typeof Symbol == "function" && Symbol.iterator, m = s && o[s], i = 0;
    if (m) return m.call(o);
    if (o && typeof o.length == "number") return {
      next: function() {
        return o && i >= o.length && (o = void 0), { value: o && o[i++], done: !o };
      }
    };
    throw new TypeError(s ? "Object is not iterable." : "Symbol.iterator is not defined.");
  }, Arrays = (
    /** @class */
    (function() {
      function Arrays2() {
      }
      return Arrays2.fill = function(a, val) {
        for (var i = 0, len = a.length; i < len; i++)
          a[i] = val;
      }, Arrays2.fillWithin = function(a, fromIndex, toIndex, val) {
        Arrays2.rangeCheck(a.length, fromIndex, toIndex);
        for (var i = fromIndex; i < toIndex; i++)
          a[i] = val;
      }, Arrays2.rangeCheck = function(arrayLength, fromIndex, toIndex) {
        if (fromIndex > toIndex)
          throw new IllegalArgumentException_default("fromIndex(" + fromIndex + ") > toIndex(" + toIndex + ")");
        if (fromIndex < 0)
          throw new ArrayIndexOutOfBoundsException_default(fromIndex);
        if (toIndex > arrayLength)
          throw new ArrayIndexOutOfBoundsException_default(toIndex);
      }, Arrays2.asList = function() {
        for (var args = [], _i = 0; _i < arguments.length; _i++)
          args[_i] = arguments[_i];
        return args;
      }, Arrays2.create = function(rows, cols, value) {
        var arr = Array.from({ length: rows });
        return arr.map(function(x) {
          return Array.from({ length: cols }).fill(value);
        });
      }, Arrays2.createInt32Array = function(rows, cols, value) {
        var arr = Array.from({ length: rows });
        return arr.map(function(x) {
          return Int32Array.from({ length: cols }).fill(value);
        });
      }, Arrays2.equals = function(first, second) {
        if (!first || !second || !first.length || !second.length || first.length !== second.length)
          return !1;
        for (var i = 0, length_1 = first.length; i < length_1; i++)
          if (first[i] !== second[i])
            return !1;
        return !0;
      }, Arrays2.hashCode = function(a) {
        var e_1, _a;
        if (a === null)
          return 0;
        var result = 1;
        try {
          for (var a_1 = __values(a), a_1_1 = a_1.next(); !a_1_1.done; a_1_1 = a_1.next()) {
            var element = a_1_1.value;
            result = 31 * result + element;
          }
        } catch (e_1_1) {
          e_1 = { error: e_1_1 };
        } finally {
          try {
            a_1_1 && !a_1_1.done && (_a = a_1.return) && _a.call(a_1);
          } finally {
            if (e_1) throw e_1.error;
          }
        }
        return result;
      }, Arrays2.fillUint8Array = function(a, value) {
        for (var i = 0; i !== a.length; i++)
          a[i] = value;
      }, Arrays2.copyOf = function(original, newLength) {
        return original.slice(0, newLength);
      }, Arrays2.copyOfUint8Array = function(original, newLength) {
        if (original.length <= newLength) {
          var newArray = new Uint8Array(newLength);
          return newArray.set(original), newArray;
        }
        return original.slice(0, newLength);
      }, Arrays2.copyOfRange = function(original, from, to) {
        var newLength = to - from, copy = new Int32Array(newLength);
        return System_default.arraycopy(original, from, copy, 0, newLength), copy;
      }, Arrays2.binarySearch = function(ar, el, comparator) {
        comparator === void 0 && (comparator = Arrays2.numberComparator);
        for (var m = 0, n = ar.length - 1; m <= n; ) {
          var k = n + m >> 1, cmp = comparator(el, ar[k]);
          if (cmp > 0)
            m = k + 1;
          else if (cmp < 0)
            n = k - 1;
          else
            return k;
        }
        return -m - 1;
      }, Arrays2.numberComparator = function(a, b) {
        return a - b;
      }, Arrays2;
    })()
  ), Arrays_default = Arrays;

  // ../tools/node_modules/@zxing/library/esm/core/util/Integer.js
  var Integer = (
    /** @class */
    (function() {
      function Integer2() {
      }
      return Integer2.numberOfTrailingZeros = function(i) {
        var y;
        if (i === 0)
          return 32;
        var n = 31;
        return y = i << 16, y !== 0 && (n -= 16, i = y), y = i << 8, y !== 0 && (n -= 8, i = y), y = i << 4, y !== 0 && (n -= 4, i = y), y = i << 2, y !== 0 && (n -= 2, i = y), n - (i << 1 >>> 31);
      }, Integer2.numberOfLeadingZeros = function(i) {
        if (i === 0)
          return 32;
        var n = 1;
        return i >>> 16 || (n += 16, i <<= 16), i >>> 24 || (n += 8, i <<= 8), i >>> 28 || (n += 4, i <<= 4), i >>> 30 || (n += 2, i <<= 2), n -= i >>> 31, n;
      }, Integer2.toHexString = function(i) {
        return i.toString(16);
      }, Integer2.toBinaryString = function(intNumber) {
        return String(parseInt(String(intNumber), 2));
      }, Integer2.bitCount = function(i) {
        return i = i - (i >>> 1 & 1431655765), i = (i & 858993459) + (i >>> 2 & 858993459), i = i + (i >>> 4) & 252645135, i = i + (i >>> 8), i = i + (i >>> 16), i & 63;
      }, Integer2.truncDivision = function(dividend, divisor) {
        return Math.trunc(dividend / divisor);
      }, Integer2.parseInt = function(num, radix) {
        return radix === void 0 && (radix = void 0), parseInt(num, radix);
      }, Integer2.MIN_VALUE_32_BITS = -2147483648, Integer2.MAX_VALUE = Number.MAX_SAFE_INTEGER, Integer2;
    })()
  ), Integer_default = Integer;

  // ../tools/node_modules/@zxing/library/esm/core/common/BitArray.js
  var BitArray = (
    /** @class */
    (function() {
      function BitArray2(size, bits) {
        size === void 0 ? (this.size = 0, this.bits = new Int32Array(1)) : (this.size = size, bits == null ? this.bits = BitArray2.makeArray(size) : this.bits = bits);
      }
      return BitArray2.prototype.getSize = function() {
        return this.size;
      }, BitArray2.prototype.getSizeInBytes = function() {
        return Math.floor((this.size + 7) / 8);
      }, BitArray2.prototype.ensureCapacity = function(size) {
        if (size > this.bits.length * 32) {
          var newBits = BitArray2.makeArray(size);
          System_default.arraycopy(this.bits, 0, newBits, 0, this.bits.length), this.bits = newBits;
        }
      }, BitArray2.prototype.get = function(i) {
        return (this.bits[Math.floor(i / 32)] & 1 << (i & 31)) !== 0;
      }, BitArray2.prototype.set = function(i) {
        this.bits[Math.floor(i / 32)] |= 1 << (i & 31);
      }, BitArray2.prototype.flip = function(i) {
        this.bits[Math.floor(i / 32)] ^= 1 << (i & 31);
      }, BitArray2.prototype.getNextSet = function(from) {
        var size = this.size;
        if (from >= size)
          return size;
        var bits = this.bits, bitsOffset = Math.floor(from / 32), currentBits = bits[bitsOffset];
        currentBits &= ~((1 << (from & 31)) - 1);
        for (var length = bits.length; currentBits === 0; ) {
          if (++bitsOffset === length)
            return size;
          currentBits = bits[bitsOffset];
        }
        var result = bitsOffset * 32 + Integer_default.numberOfTrailingZeros(currentBits);
        return result > size ? size : result;
      }, BitArray2.prototype.getNextUnset = function(from) {
        var size = this.size;
        if (from >= size)
          return size;
        var bits = this.bits, bitsOffset = Math.floor(from / 32), currentBits = ~bits[bitsOffset];
        currentBits &= ~((1 << (from & 31)) - 1);
        for (var length = bits.length; currentBits === 0; ) {
          if (++bitsOffset === length)
            return size;
          currentBits = ~bits[bitsOffset];
        }
        var result = bitsOffset * 32 + Integer_default.numberOfTrailingZeros(currentBits);
        return result > size ? size : result;
      }, BitArray2.prototype.setBulk = function(i, newBits) {
        this.bits[Math.floor(i / 32)] = newBits;
      }, BitArray2.prototype.setRange = function(start, end) {
        if (end < start || start < 0 || end > this.size)
          throw new IllegalArgumentException_default();
        if (end !== start) {
          end--;
          for (var firstInt = Math.floor(start / 32), lastInt = Math.floor(end / 32), bits = this.bits, i = firstInt; i <= lastInt; i++) {
            var firstBit = i > firstInt ? 0 : start & 31, lastBit = i < lastInt ? 31 : end & 31, mask = (2 << lastBit) - (1 << firstBit);
            bits[i] |= mask;
          }
        }
      }, BitArray2.prototype.clear = function() {
        for (var max = this.bits.length, bits = this.bits, i = 0; i < max; i++)
          bits[i] = 0;
      }, BitArray2.prototype.isRange = function(start, end, value) {
        if (end < start || start < 0 || end > this.size)
          throw new IllegalArgumentException_default();
        if (end === start)
          return !0;
        end--;
        for (var firstInt = Math.floor(start / 32), lastInt = Math.floor(end / 32), bits = this.bits, i = firstInt; i <= lastInt; i++) {
          var firstBit = i > firstInt ? 0 : start & 31, lastBit = i < lastInt ? 31 : end & 31, mask = (2 << lastBit) - (1 << firstBit) & 4294967295;
          if ((bits[i] & mask) !== (value ? mask : 0))
            return !1;
        }
        return !0;
      }, BitArray2.prototype.appendBit = function(bit) {
        this.ensureCapacity(this.size + 1), bit && (this.bits[Math.floor(this.size / 32)] |= 1 << (this.size & 31)), this.size++;
      }, BitArray2.prototype.appendBits = function(value, numBits) {
        if (numBits < 0 || numBits > 32)
          throw new IllegalArgumentException_default("Num bits must be between 0 and 32");
        this.ensureCapacity(this.size + numBits);
        for (var numBitsLeft = numBits; numBitsLeft > 0; numBitsLeft--)
          this.appendBit((value >> numBitsLeft - 1 & 1) === 1);
      }, BitArray2.prototype.appendBitArray = function(other) {
        var otherSize = other.size;
        this.ensureCapacity(this.size + otherSize);
        for (var i = 0; i < otherSize; i++)
          this.appendBit(other.get(i));
      }, BitArray2.prototype.xor = function(other) {
        if (this.size !== other.size)
          throw new IllegalArgumentException_default("Sizes don't match");
        for (var bits = this.bits, i = 0, length_1 = bits.length; i < length_1; i++)
          bits[i] ^= other.bits[i];
      }, BitArray2.prototype.toBytes = function(bitOffset, array, offset, numBytes) {
        for (var i = 0; i < numBytes; i++) {
          for (var theByte = 0, j = 0; j < 8; j++)
            this.get(bitOffset) && (theByte |= 1 << 7 - j), bitOffset++;
          array[offset + i] = /*(byte)*/
          theByte;
        }
      }, BitArray2.prototype.getBitArray = function() {
        return this.bits;
      }, BitArray2.prototype.reverse = function() {
        for (var newBits = new Int32Array(this.bits.length), len = Math.floor((this.size - 1) / 32), oldBitsLen = len + 1, bits = this.bits, i = 0; i < oldBitsLen; i++) {
          var x = bits[i];
          x = x >> 1 & 1431655765 | (x & 1431655765) << 1, x = x >> 2 & 858993459 | (x & 858993459) << 2, x = x >> 4 & 252645135 | (x & 252645135) << 4, x = x >> 8 & 16711935 | (x & 16711935) << 8, x = x >> 16 & 65535 | (x & 65535) << 16, newBits[len - i] = /*(int)*/
          x;
        }
        if (this.size !== oldBitsLen * 32) {
          for (var leftOffset = oldBitsLen * 32 - this.size, currentInt = newBits[0] >>> leftOffset, i = 1; i < oldBitsLen; i++) {
            var nextInt = newBits[i];
            currentInt |= nextInt << 32 - leftOffset, newBits[i - 1] = currentInt, currentInt = nextInt >>> leftOffset;
          }
          newBits[oldBitsLen - 1] = currentInt;
        }
        this.bits = newBits;
      }, BitArray2.makeArray = function(size) {
        return new Int32Array(Math.floor((size + 31) / 32));
      }, BitArray2.prototype.equals = function(o) {
        if (!(o instanceof BitArray2))
          return !1;
        var other = o;
        return this.size === other.size && Arrays_default.equals(this.bits, other.bits);
      }, BitArray2.prototype.hashCode = function() {
        return 31 * this.size + Arrays_default.hashCode(this.bits);
      }, BitArray2.prototype.toString = function() {
        for (var result = "", i = 0, size = this.size; i < size; i++)
          (i & 7) === 0 && (result += " "), result += this.get(i) ? "X" : ".";
        return result;
      }, BitArray2.prototype.clone = function() {
        return new BitArray2(this.size, this.bits.slice());
      }, BitArray2.prototype.toArray = function() {
        for (var result = [], i = 0, size = this.size; i < size; i++)
          result.push(this.get(i));
        return result;
      }, BitArray2;
    })()
  ), BitArray_default = BitArray;

  // ../tools/node_modules/@zxing/library/esm/core/ResultMetadataType.js
  var ResultMetadataType;
  (function(ResultMetadataType2) {
    ResultMetadataType2[ResultMetadataType2.OTHER = 0] = "OTHER", ResultMetadataType2[ResultMetadataType2.ORIENTATION = 1] = "ORIENTATION", ResultMetadataType2[ResultMetadataType2.BYTE_SEGMENTS = 2] = "BYTE_SEGMENTS", ResultMetadataType2[ResultMetadataType2.ERROR_CORRECTION_LEVEL = 3] = "ERROR_CORRECTION_LEVEL", ResultMetadataType2[ResultMetadataType2.ISSUE_NUMBER = 4] = "ISSUE_NUMBER", ResultMetadataType2[ResultMetadataType2.SUGGESTED_PRICE = 5] = "SUGGESTED_PRICE", ResultMetadataType2[ResultMetadataType2.POSSIBLE_COUNTRY = 6] = "POSSIBLE_COUNTRY", ResultMetadataType2[ResultMetadataType2.UPC_EAN_EXTENSION = 7] = "UPC_EAN_EXTENSION", ResultMetadataType2[ResultMetadataType2.PDF417_EXTRA_METADATA = 8] = "PDF417_EXTRA_METADATA", ResultMetadataType2[ResultMetadataType2.STRUCTURED_APPEND_SEQUENCE = 9] = "STRUCTURED_APPEND_SEQUENCE", ResultMetadataType2[ResultMetadataType2.STRUCTURED_APPEND_PARITY = 10] = "STRUCTURED_APPEND_PARITY", ResultMetadataType2[ResultMetadataType2.ERRORS_CORRECTED = 11] = "ERRORS_CORRECTED";
  })(ResultMetadataType || (ResultMetadataType = {}));
  var ResultMetadataType_default = ResultMetadataType;

  // ../tools/node_modules/@zxing/library/esm/core/common/detector/MathUtils.js
  var MathUtils = (
    /** @class */
    (function() {
      function MathUtils2() {
      }
      return MathUtils2.round = function(d) {
        return isNaN(d) ? 0 : d <= Number.MIN_SAFE_INTEGER ? Number.MIN_SAFE_INTEGER : d >= Number.MAX_SAFE_INTEGER ? Number.MAX_SAFE_INTEGER : (
          /*(int) */
          d + (d < 0 ? -0.5 : 0.5) | 0
        );
      }, MathUtils2.distance = function(aX, aY, bX, bY) {
        var xDiff = aX - bX, yDiff = aY - bY;
        return (
          /*(float) */
          Math.sqrt(xDiff * xDiff + yDiff * yDiff)
        );
      }, MathUtils2.sum = function(array) {
        for (var count = 0, i = 0, length_1 = array.length; i !== length_1; i++) {
          var a = array[i];
          count += a;
        }
        return count;
      }, MathUtils2;
    })()
  ), MathUtils_default = MathUtils;

  // ../tools/node_modules/@zxing/library/esm/core/util/Float.js
  var Float = (
    /** @class */
    (function() {
      function Float2() {
      }
      return Float2.floatToIntBits = function(f) {
        return f;
      }, Float2.MAX_VALUE = Number.MAX_SAFE_INTEGER, Float2;
    })()
  ), Float_default = Float;

  // ../tools/node_modules/@zxing/library/esm/core/ResultPoint.js
  var ResultPoint = (
    /** @class */
    (function() {
      function ResultPoint2(x, y) {
        this.x = x, this.y = y;
      }
      return ResultPoint2.prototype.getX = function() {
        return this.x;
      }, ResultPoint2.prototype.getY = function() {
        return this.y;
      }, ResultPoint2.prototype.equals = function(other) {
        if (other instanceof ResultPoint2) {
          var otherPoint = other;
          return this.x === otherPoint.x && this.y === otherPoint.y;
        }
        return !1;
      }, ResultPoint2.prototype.hashCode = function() {
        return 31 * Float_default.floatToIntBits(this.x) + Float_default.floatToIntBits(this.y);
      }, ResultPoint2.prototype.toString = function() {
        return "(" + this.x + "," + this.y + ")";
      }, ResultPoint2.orderBestPatterns = function(patterns) {
        var zeroOneDistance = this.distance(patterns[0], patterns[1]), oneTwoDistance = this.distance(patterns[1], patterns[2]), zeroTwoDistance = this.distance(patterns[0], patterns[2]), pointA, pointB, pointC;
        if (oneTwoDistance >= zeroOneDistance && oneTwoDistance >= zeroTwoDistance ? (pointB = patterns[0], pointA = patterns[1], pointC = patterns[2]) : zeroTwoDistance >= oneTwoDistance && zeroTwoDistance >= zeroOneDistance ? (pointB = patterns[1], pointA = patterns[0], pointC = patterns[2]) : (pointB = patterns[2], pointA = patterns[0], pointC = patterns[1]), this.crossProductZ(pointA, pointB, pointC) < 0) {
          var temp = pointA;
          pointA = pointC, pointC = temp;
        }
        patterns[0] = pointA, patterns[1] = pointB, patterns[2] = pointC;
      }, ResultPoint2.distance = function(pattern1, pattern2) {
        return MathUtils_default.distance(pattern1.x, pattern1.y, pattern2.x, pattern2.y);
      }, ResultPoint2.crossProductZ = function(pointA, pointB, pointC) {
        var bX = pointB.x, bY = pointB.y;
        return (pointC.x - bX) * (pointA.y - bY) - (pointC.y - bY) * (pointA.x - bX);
      }, ResultPoint2;
    })()
  ), ResultPoint_default = ResultPoint;

  // ../tools/node_modules/@zxing/library/esm/core/NotFoundException.js
  var __extends6 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), NotFoundException = (
    /** @class */
    (function(_super) {
      __extends6(NotFoundException2, _super);
      function NotFoundException2() {
        return _super !== null && _super.apply(this, arguments) || this;
      }
      return NotFoundException2.getNotFoundInstance = function() {
        return new NotFoundException2();
      }, NotFoundException2.kind = "NotFoundException", NotFoundException2;
    })(Exception_default)
  ), NotFoundException_default = NotFoundException;

  // ../tools/node_modules/@zxing/library/esm/core/oned/OneDReader.js
  var OneDReader = (
    /** @class */
    (function() {
      function OneDReader2() {
      }
      return OneDReader2.prototype.decode = function(image, hints) {
        try {
          return this.doDecode(image, hints);
        } catch {
          var tryHarder = hints && hints.get(DecodeHintType_default.TRY_HARDER) === !0;
          if (tryHarder && image.isRotateSupported()) {
            var rotatedImage = image.rotateCounterClockwise(), result = this.doDecode(rotatedImage, hints), metadata = result.getResultMetadata(), orientation_1 = 270;
            metadata !== null && metadata.get(ResultMetadataType_default.ORIENTATION) === !0 && (orientation_1 = orientation_1 + metadata.get(ResultMetadataType_default.ORIENTATION) % 360), result.putMetadata(ResultMetadataType_default.ORIENTATION, orientation_1);
            var points = result.getResultPoints();
            if (points !== null)
              for (var height = rotatedImage.getHeight(), i = 0; i < points.length; i++)
                points[i] = new ResultPoint_default(height - points[i].getY() - 1, points[i].getX());
            return result;
          } else
            throw new NotFoundException_default();
        }
      }, OneDReader2.prototype.reset = function() {
      }, OneDReader2.prototype.doDecode = function(image, hints) {
        var width = image.getWidth(), height = image.getHeight(), row = new BitArray_default(width), tryHarder = hints && hints.get(DecodeHintType_default.TRY_HARDER) === !0, rowStep = Math.max(1, height >> (tryHarder ? 8 : 5)), maxLines;
        tryHarder ? maxLines = height : maxLines = 25;
        for (var middle = Math.trunc(height / 2), x = 0; x < maxLines; x++) {
          var rowStepsAboveOrBelow = Math.trunc((x + 1) / 2), isAbove = (x & 1) === 0, rowNumber = middle + rowStep * (isAbove ? rowStepsAboveOrBelow : -rowStepsAboveOrBelow);
          if (rowNumber < 0 || rowNumber >= height)
            break;
          try {
            row = image.getBlackRow(rowNumber, row);
          } catch {
            continue;
          }
          for (var _loop_1 = function(attempt2) {
            if (attempt2 === 1 && (row.reverse(), hints && hints.get(DecodeHintType_default.NEED_RESULT_POINT_CALLBACK) === !0)) {
              var newHints_1 = /* @__PURE__ */ new Map();
              hints.forEach(function(hint, key) {
                return newHints_1.set(key, hint);
              }), newHints_1.delete(DecodeHintType_default.NEED_RESULT_POINT_CALLBACK), hints = newHints_1;
            }
            try {
              var result = this_1.decodeRow(rowNumber, row, hints);
              if (attempt2 === 1) {
                result.putMetadata(ResultMetadataType_default.ORIENTATION, 180);
                var points = result.getResultPoints();
                points !== null && (points[0] = new ResultPoint_default(width - points[0].getX() - 1, points[0].getY()), points[1] = new ResultPoint_default(width - points[1].getX() - 1, points[1].getY()));
              }
              return { value: result };
            } catch {
            }
          }, this_1 = this, attempt = 0; attempt < 2; attempt++) {
            var state_1 = _loop_1(attempt);
            if (typeof state_1 == "object")
              return state_1.value;
          }
        }
        throw new NotFoundException_default();
      }, OneDReader2.recordPattern = function(row, start, counters) {
        for (var numCounters = counters.length, index = 0; index < numCounters; index++)
          counters[index] = 0;
        var end = row.getSize();
        if (start >= end)
          throw new NotFoundException_default();
        for (var isWhite = !row.get(start), counterPosition = 0, i = start; i < end; ) {
          if (row.get(i) !== isWhite)
            counters[counterPosition]++;
          else {
            if (++counterPosition === numCounters)
              break;
            counters[counterPosition] = 1, isWhite = !isWhite;
          }
          i++;
        }
        if (!(counterPosition === numCounters || counterPosition === numCounters - 1 && i === end))
          throw new NotFoundException_default();
      }, OneDReader2.recordPatternInReverse = function(row, start, counters) {
        for (var numTransitionsLeft = counters.length, last = row.get(start); start > 0 && numTransitionsLeft >= 0; )
          row.get(--start) !== last && (numTransitionsLeft--, last = !last);
        if (numTransitionsLeft >= 0)
          throw new NotFoundException_default();
        OneDReader2.recordPattern(row, start + 1, counters);
      }, OneDReader2.patternMatchVariance = function(counters, pattern, maxIndividualVariance) {
        for (var numCounters = counters.length, total = 0, patternLength = 0, i = 0; i < numCounters; i++)
          total += counters[i], patternLength += pattern[i];
        if (total < patternLength)
          return Number.POSITIVE_INFINITY;
        var unitBarWidth = total / patternLength;
        maxIndividualVariance *= unitBarWidth;
        for (var totalVariance = 0, x = 0; x < numCounters; x++) {
          var counter = counters[x], scaledPattern = pattern[x] * unitBarWidth, variance = counter > scaledPattern ? counter - scaledPattern : scaledPattern - counter;
          if (variance > maxIndividualVariance)
            return Number.POSITIVE_INFINITY;
          totalVariance += variance;
        }
        return totalVariance / total;
      }, OneDReader2;
    })()
  ), OneDReader_default = OneDReader;

  // ../tools/node_modules/@zxing/library/esm/core/FormatException.js
  var __extends7 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), FormatException = (
    /** @class */
    (function(_super) {
      __extends7(FormatException2, _super);
      function FormatException2() {
        return _super !== null && _super.apply(this, arguments) || this;
      }
      return FormatException2.getFormatInstance = function() {
        return new FormatException2();
      }, FormatException2.kind = "FormatException", FormatException2;
    })(Exception_default)
  ), FormatException_default = FormatException;

  // ../tools/node_modules/@zxing/library/esm/core/oned/AbstractUPCEANReader.js
  var __extends8 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), __read = function(o, n) {
    var m = typeof Symbol == "function" && o[Symbol.iterator];
    if (!m) return o;
    var i = m.call(o), r, ar = [], e;
    try {
      for (; (n === void 0 || n-- > 0) && !(r = i.next()).done; ) ar.push(r.value);
    } catch (error) {
      e = { error };
    } finally {
      try {
        r && !r.done && (m = i.return) && m.call(i);
      } finally {
        if (e) throw e.error;
      }
    }
    return ar;
  }, __spreadArray = function(to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++)
      (ar || !(i in from)) && (ar || (ar = Array.prototype.slice.call(from, 0, i)), ar[i] = from[i]);
    return to.concat(ar || Array.prototype.slice.call(from));
  }, AbstractUPCEANReader = (
    /** @class */
    (function(_super) {
      __extends8(AbstractUPCEANReader2, _super);
      function AbstractUPCEANReader2() {
        var _this = _super.apply(this, __spreadArray([], __read(arguments), !1)) || this;
        return _this.decodeRowStringBuffer = "", _this;
      }
      return AbstractUPCEANReader2.findStartGuardPattern = function(row) {
        for (var foundStart = !1, startRange, nextStart = 0, counters = Int32Array.from([0, 0, 0]); !foundStart; ) {
          counters = Int32Array.from([0, 0, 0]), startRange = AbstractUPCEANReader2.findGuardPattern(row, nextStart, !1, this.START_END_PATTERN, counters);
          var start = startRange[0];
          nextStart = startRange[1];
          var quietStart = start - (nextStart - start);
          quietStart >= 0 && (foundStart = row.isRange(quietStart, start, !1));
        }
        return startRange;
      }, AbstractUPCEANReader2.checkChecksum = function(s) {
        return AbstractUPCEANReader2.checkStandardUPCEANChecksum(s);
      }, AbstractUPCEANReader2.checkStandardUPCEANChecksum = function(s) {
        var length = s.length;
        if (length === 0)
          return !1;
        var check = parseInt(s.charAt(length - 1), 10);
        return AbstractUPCEANReader2.getStandardUPCEANChecksum(s.substring(0, length - 1)) === check;
      }, AbstractUPCEANReader2.getStandardUPCEANChecksum = function(s) {
        for (var length = s.length, sum = 0, i = length - 1; i >= 0; i -= 2) {
          var digit = s.charAt(i).charCodeAt(0) - 48;
          if (digit < 0 || digit > 9)
            throw new FormatException_default();
          sum += digit;
        }
        sum *= 3;
        for (var i = length - 2; i >= 0; i -= 2) {
          var digit = s.charAt(i).charCodeAt(0) - 48;
          if (digit < 0 || digit > 9)
            throw new FormatException_default();
          sum += digit;
        }
        return (1e3 - sum) % 10;
      }, AbstractUPCEANReader2.decodeEnd = function(row, endStart) {
        return AbstractUPCEANReader2.findGuardPattern(row, endStart, !1, AbstractUPCEANReader2.START_END_PATTERN, new Int32Array(AbstractUPCEANReader2.START_END_PATTERN.length).fill(0));
      }, AbstractUPCEANReader2.findGuardPatternWithoutCounters = function(row, rowOffset, whiteFirst, pattern) {
        return this.findGuardPattern(row, rowOffset, whiteFirst, pattern, new Int32Array(pattern.length));
      }, AbstractUPCEANReader2.findGuardPattern = function(row, rowOffset, whiteFirst, pattern, counters) {
        var width = row.getSize();
        rowOffset = whiteFirst ? row.getNextUnset(rowOffset) : row.getNextSet(rowOffset);
        for (var counterPosition = 0, patternStart = rowOffset, patternLength = pattern.length, isWhite = whiteFirst, x = rowOffset; x < width; x++)
          if (row.get(x) !== isWhite)
            counters[counterPosition]++;
          else {
            if (counterPosition === patternLength - 1) {
              if (OneDReader_default.patternMatchVariance(counters, pattern, AbstractUPCEANReader2.MAX_INDIVIDUAL_VARIANCE) < AbstractUPCEANReader2.MAX_AVG_VARIANCE)
                return Int32Array.from([patternStart, x]);
              patternStart += counters[0] + counters[1];
              for (var slice = counters.slice(2, counters.length), i = 0; i < counterPosition - 1; i++)
                counters[i] = slice[i];
              counters[counterPosition - 1] = 0, counters[counterPosition] = 0, counterPosition--;
            } else
              counterPosition++;
            counters[counterPosition] = 1, isWhite = !isWhite;
          }
        throw new NotFoundException_default();
      }, AbstractUPCEANReader2.decodeDigit = function(row, counters, rowOffset, patterns) {
        this.recordPattern(row, rowOffset, counters);
        for (var bestVariance = this.MAX_AVG_VARIANCE, bestMatch = -1, max = patterns.length, i = 0; i < max; i++) {
          var pattern = patterns[i], variance = OneDReader_default.patternMatchVariance(counters, pattern, AbstractUPCEANReader2.MAX_INDIVIDUAL_VARIANCE);
          variance < bestVariance && (bestVariance = variance, bestMatch = i);
        }
        if (bestMatch >= 0)
          return bestMatch;
        throw new NotFoundException_default();
      }, AbstractUPCEANReader2.MAX_AVG_VARIANCE = 0.48, AbstractUPCEANReader2.MAX_INDIVIDUAL_VARIANCE = 0.7, AbstractUPCEANReader2.START_END_PATTERN = Int32Array.from([1, 1, 1]), AbstractUPCEANReader2.MIDDLE_PATTERN = Int32Array.from([1, 1, 1, 1, 1]), AbstractUPCEANReader2.END_PATTERN = Int32Array.from([1, 1, 1, 1, 1, 1]), AbstractUPCEANReader2.L_PATTERNS = [
        Int32Array.from([3, 2, 1, 1]),
        // 0
        Int32Array.from([2, 2, 2, 1]),
        // 1
        Int32Array.from([2, 1, 2, 2]),
        // 2
        Int32Array.from([1, 4, 1, 1]),
        // 3
        Int32Array.from([1, 1, 3, 2]),
        // 4
        Int32Array.from([1, 2, 3, 1]),
        // 5
        Int32Array.from([1, 1, 1, 4]),
        // 6
        Int32Array.from([1, 3, 1, 2]),
        // 7
        Int32Array.from([1, 2, 1, 3]),
        // 8
        Int32Array.from([3, 1, 1, 2])
        // 9
      ], AbstractUPCEANReader2;
    })(OneDReader_default)
  ), AbstractUPCEANReader_default = AbstractUPCEANReader;

  // ../tools/node_modules/@zxing/library/esm/core/oned/UPCEANExtension5Support.js
  var __values2 = function(o) {
    var s = typeof Symbol == "function" && Symbol.iterator, m = s && o[s], i = 0;
    if (m) return m.call(o);
    if (o && typeof o.length == "number") return {
      next: function() {
        return o && i >= o.length && (o = void 0), { value: o && o[i++], done: !o };
      }
    };
    throw new TypeError(s ? "Object is not iterable." : "Symbol.iterator is not defined.");
  }, UPCEANExtension5Support = (
    /** @class */
    (function() {
      function UPCEANExtension5Support2() {
        this.CHECK_DIGIT_ENCODINGS = [24, 20, 18, 17, 12, 6, 3, 10, 9, 5], this.decodeMiddleCounters = Int32Array.from([0, 0, 0, 0]), this.decodeRowStringBuffer = "";
      }
      return UPCEANExtension5Support2.prototype.decodeRow = function(rowNumber, row, extensionStartRange) {
        var result = this.decodeRowStringBuffer, end = this.decodeMiddle(row, extensionStartRange, result), resultString = result.toString(), extensionData = UPCEANExtension5Support2.parseExtensionString(resultString), resultPoints = [
          new ResultPoint_default((extensionStartRange[0] + extensionStartRange[1]) / 2, rowNumber),
          new ResultPoint_default(end, rowNumber)
        ], extensionResult = new Result_default(resultString, null, 0, resultPoints, BarcodeFormat_default.UPC_EAN_EXTENSION, (/* @__PURE__ */ new Date()).getTime());
        return extensionData != null && extensionResult.putAllMetadata(extensionData), extensionResult;
      }, UPCEANExtension5Support2.prototype.decodeMiddle = function(row, startRange, resultString) {
        var e_1, _a, counters = this.decodeMiddleCounters;
        counters[0] = 0, counters[1] = 0, counters[2] = 0, counters[3] = 0;
        for (var end = row.getSize(), rowOffset = startRange[1], lgPatternFound = 0, x = 0; x < 5 && rowOffset < end; x++) {
          var bestMatch = AbstractUPCEANReader_default.decodeDigit(row, counters, rowOffset, AbstractUPCEANReader_default.L_AND_G_PATTERNS);
          resultString += String.fromCharCode(48 + bestMatch % 10);
          try {
            for (var counters_1 = (e_1 = void 0, __values2(counters)), counters_1_1 = counters_1.next(); !counters_1_1.done; counters_1_1 = counters_1.next()) {
              var counter = counters_1_1.value;
              rowOffset += counter;
            }
          } catch (e_1_1) {
            e_1 = { error: e_1_1 };
          } finally {
            try {
              counters_1_1 && !counters_1_1.done && (_a = counters_1.return) && _a.call(counters_1);
            } finally {
              if (e_1) throw e_1.error;
            }
          }
          bestMatch >= 10 && (lgPatternFound |= 1 << 4 - x), x !== 4 && (rowOffset = row.getNextSet(rowOffset), rowOffset = row.getNextUnset(rowOffset));
        }
        if (resultString.length !== 5)
          throw new NotFoundException_default();
        var checkDigit = this.determineCheckDigit(lgPatternFound);
        if (UPCEANExtension5Support2.extensionChecksum(resultString.toString()) !== checkDigit)
          throw new NotFoundException_default();
        return rowOffset;
      }, UPCEANExtension5Support2.extensionChecksum = function(s) {
        for (var length = s.length, sum = 0, i = length - 2; i >= 0; i -= 2)
          sum += s.charAt(i).charCodeAt(0) - 48;
        sum *= 3;
        for (var i = length - 1; i >= 0; i -= 2)
          sum += s.charAt(i).charCodeAt(0) - 48;
        return sum *= 3, sum % 10;
      }, UPCEANExtension5Support2.prototype.determineCheckDigit = function(lgPatternFound) {
        for (var d = 0; d < 10; d++)
          if (lgPatternFound === this.CHECK_DIGIT_ENCODINGS[d])
            return d;
        throw new NotFoundException_default();
      }, UPCEANExtension5Support2.parseExtensionString = function(raw) {
        if (raw.length !== 5)
          return null;
        var value = UPCEANExtension5Support2.parseExtension5String(raw);
        return value == null ? null : /* @__PURE__ */ new Map([[ResultMetadataType_default.SUGGESTED_PRICE, value]]);
      }, UPCEANExtension5Support2.parseExtension5String = function(raw) {
        var currency;
        switch (raw.charAt(0)) {
          case "0":
            currency = "\xA3";
            break;
          case "5":
            currency = "$";
            break;
          case "9":
            switch (raw) {
              case "90000":
                return null;
              case "99991":
                return "0.00";
              case "99990":
                return "Used";
            }
            currency = "";
            break;
          default:
            currency = "";
            break;
        }
        var rawAmount = parseInt(raw.substring(1)), unitsString = (rawAmount / 100).toString(), hundredths = rawAmount % 100, hundredthsString = hundredths < 10 ? "0" + hundredths : hundredths.toString();
        return currency + unitsString + "." + hundredthsString;
      }, UPCEANExtension5Support2;
    })()
  ), UPCEANExtension5Support_default = UPCEANExtension5Support;

  // ../tools/node_modules/@zxing/library/esm/core/oned/UPCEANExtension2Support.js
  var __values3 = function(o) {
    var s = typeof Symbol == "function" && Symbol.iterator, m = s && o[s], i = 0;
    if (m) return m.call(o);
    if (o && typeof o.length == "number") return {
      next: function() {
        return o && i >= o.length && (o = void 0), { value: o && o[i++], done: !o };
      }
    };
    throw new TypeError(s ? "Object is not iterable." : "Symbol.iterator is not defined.");
  }, UPCEANExtension2Support = (
    /** @class */
    (function() {
      function UPCEANExtension2Support2() {
        this.decodeMiddleCounters = Int32Array.from([0, 0, 0, 0]), this.decodeRowStringBuffer = "";
      }
      return UPCEANExtension2Support2.prototype.decodeRow = function(rowNumber, row, extensionStartRange) {
        var result = this.decodeRowStringBuffer, end = this.decodeMiddle(row, extensionStartRange, result), resultString = result.toString(), extensionData = UPCEANExtension2Support2.parseExtensionString(resultString), resultPoints = [
          new ResultPoint_default((extensionStartRange[0] + extensionStartRange[1]) / 2, rowNumber),
          new ResultPoint_default(end, rowNumber)
        ], extensionResult = new Result_default(resultString, null, 0, resultPoints, BarcodeFormat_default.UPC_EAN_EXTENSION, (/* @__PURE__ */ new Date()).getTime());
        return extensionData != null && extensionResult.putAllMetadata(extensionData), extensionResult;
      }, UPCEANExtension2Support2.prototype.decodeMiddle = function(row, startRange, resultString) {
        var e_1, _a, counters = this.decodeMiddleCounters;
        counters[0] = 0, counters[1] = 0, counters[2] = 0, counters[3] = 0;
        for (var end = row.getSize(), rowOffset = startRange[1], checkParity = 0, x = 0; x < 2 && rowOffset < end; x++) {
          var bestMatch = AbstractUPCEANReader_default.decodeDigit(row, counters, rowOffset, AbstractUPCEANReader_default.L_AND_G_PATTERNS);
          resultString += String.fromCharCode(48 + bestMatch % 10);
          try {
            for (var counters_1 = (e_1 = void 0, __values3(counters)), counters_1_1 = counters_1.next(); !counters_1_1.done; counters_1_1 = counters_1.next()) {
              var counter = counters_1_1.value;
              rowOffset += counter;
            }
          } catch (e_1_1) {
            e_1 = { error: e_1_1 };
          } finally {
            try {
              counters_1_1 && !counters_1_1.done && (_a = counters_1.return) && _a.call(counters_1);
            } finally {
              if (e_1) throw e_1.error;
            }
          }
          bestMatch >= 10 && (checkParity |= 1 << 1 - x), x !== 1 && (rowOffset = row.getNextSet(rowOffset), rowOffset = row.getNextUnset(rowOffset));
        }
        if (resultString.length !== 2)
          throw new NotFoundException_default();
        if (parseInt(resultString.toString()) % 4 !== checkParity)
          throw new NotFoundException_default();
        return rowOffset;
      }, UPCEANExtension2Support2.parseExtensionString = function(raw) {
        return raw.length !== 2 ? null : /* @__PURE__ */ new Map([[ResultMetadataType_default.ISSUE_NUMBER, parseInt(raw)]]);
      }, UPCEANExtension2Support2;
    })()
  ), UPCEANExtension2Support_default = UPCEANExtension2Support;

  // ../tools/node_modules/@zxing/library/esm/core/oned/UPCEANExtensionSupport.js
  var UPCEANExtensionSupport = (
    /** @class */
    (function() {
      function UPCEANExtensionSupport2() {
      }
      return UPCEANExtensionSupport2.decodeRow = function(rowNumber, row, rowOffset) {
        var extensionStartRange = AbstractUPCEANReader_default.findGuardPattern(row, rowOffset, !1, this.EXTENSION_START_PATTERN, new Int32Array(this.EXTENSION_START_PATTERN.length).fill(0));
        try {
          var fiveSupport = new UPCEANExtension5Support_default();
          return fiveSupport.decodeRow(rowNumber, row, extensionStartRange);
        } catch {
          var twoSupport = new UPCEANExtension2Support_default();
          return twoSupport.decodeRow(rowNumber, row, extensionStartRange);
        }
      }, UPCEANExtensionSupport2.EXTENSION_START_PATTERN = Int32Array.from([1, 1, 2]), UPCEANExtensionSupport2;
    })()
  ), UPCEANExtensionSupport_default = UPCEANExtensionSupport;

  // ../tools/node_modules/@zxing/library/esm/core/ChecksumException.js
  var __extends9 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), ChecksumException = (
    /** @class */
    (function(_super) {
      __extends9(ChecksumException2, _super);
      function ChecksumException2() {
        return _super !== null && _super.apply(this, arguments) || this;
      }
      return ChecksumException2.getChecksumInstance = function() {
        return new ChecksumException2();
      }, ChecksumException2.kind = "ChecksumException", ChecksumException2;
    })(Exception_default)
  ), ChecksumException_default = ChecksumException;

  // ../tools/node_modules/@zxing/library/esm/core/oned/UPCEANReader.js
  var __extends10 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), UPCEANReader = (
    /** @class */
    (function(_super) {
      __extends10(UPCEANReader2, _super);
      function UPCEANReader2() {
        var _this = _super.call(this) || this;
        _this.decodeRowStringBuffer = "", UPCEANReader2.L_AND_G_PATTERNS = UPCEANReader2.L_PATTERNS.map(function(arr) {
          return Int32Array.from(arr);
        });
        for (var i = 10; i < 20; i++) {
          for (var widths = UPCEANReader2.L_PATTERNS[i - 10], reversedWidths = new Int32Array(widths.length), j = 0; j < widths.length; j++)
            reversedWidths[j] = widths[widths.length - j - 1];
          UPCEANReader2.L_AND_G_PATTERNS[i] = reversedWidths;
        }
        return _this;
      }
      return UPCEANReader2.prototype.decodeRow = function(rowNumber, row, hints) {
        var startGuardRange = UPCEANReader2.findStartGuardPattern(row), resultPointCallback = hints == null ? null : hints.get(DecodeHintType_default.NEED_RESULT_POINT_CALLBACK);
        if (resultPointCallback != null) {
          var resultPoint_1 = new ResultPoint_default((startGuardRange[0] + startGuardRange[1]) / 2, rowNumber);
          resultPointCallback.foundPossibleResultPoint(resultPoint_1);
        }
        var budello = this.decodeMiddle(row, startGuardRange, this.decodeRowStringBuffer), endStart = budello.rowOffset, result = budello.resultString;
        if (resultPointCallback != null) {
          var resultPoint_2 = new ResultPoint_default(endStart, rowNumber);
          resultPointCallback.foundPossibleResultPoint(resultPoint_2);
        }
        var endRange = UPCEANReader2.decodeEnd(row, endStart);
        if (resultPointCallback != null) {
          var resultPoint_3 = new ResultPoint_default((endRange[0] + endRange[1]) / 2, rowNumber);
          resultPointCallback.foundPossibleResultPoint(resultPoint_3);
        }
        var end = endRange[1], quietEnd = end + (end - endRange[0]);
        if (quietEnd >= row.getSize() || !row.isRange(end, quietEnd, !1))
          throw new NotFoundException_default();
        var resultString = result.toString();
        if (resultString.length < 8)
          throw new FormatException_default();
        if (!UPCEANReader2.checkChecksum(resultString))
          throw new ChecksumException_default();
        var left = (startGuardRange[1] + startGuardRange[0]) / 2, right = (endRange[1] + endRange[0]) / 2, format = this.getBarcodeFormat(), resultPoint = [new ResultPoint_default(left, rowNumber), new ResultPoint_default(right, rowNumber)], decodeResult = new Result_default(resultString, null, 0, resultPoint, format, (/* @__PURE__ */ new Date()).getTime()), extensionLength = 0;
        try {
          var extensionResult = UPCEANExtensionSupport_default.decodeRow(rowNumber, row, endRange[1]);
          decodeResult.putMetadata(ResultMetadataType_default.UPC_EAN_EXTENSION, extensionResult.getText()), decodeResult.putAllMetadata(extensionResult.getResultMetadata()), decodeResult.addResultPoints(extensionResult.getResultPoints()), extensionLength = extensionResult.getText().length;
        } catch {
        }
        var allowedExtensions = hints == null ? null : hints.get(DecodeHintType_default.ALLOWED_EAN_EXTENSIONS);
        if (allowedExtensions != null) {
          var valid = !1;
          for (var length_1 in allowedExtensions)
            if (extensionLength.toString() === length_1) {
              valid = !0;
              break;
            }
          if (!valid)
            throw new NotFoundException_default();
        }
        return format === BarcodeFormat_default.EAN_13 || BarcodeFormat_default.UPC_A, decodeResult;
      }, UPCEANReader2.checkChecksum = function(s) {
        return UPCEANReader2.checkStandardUPCEANChecksum(s);
      }, UPCEANReader2.checkStandardUPCEANChecksum = function(s) {
        var length = s.length;
        if (length === 0)
          return !1;
        var check = parseInt(s.charAt(length - 1), 10);
        return UPCEANReader2.getStandardUPCEANChecksum(s.substring(0, length - 1)) === check;
      }, UPCEANReader2.getStandardUPCEANChecksum = function(s) {
        for (var length = s.length, sum = 0, i = length - 1; i >= 0; i -= 2) {
          var digit = s.charAt(i).charCodeAt(0) - 48;
          if (digit < 0 || digit > 9)
            throw new FormatException_default();
          sum += digit;
        }
        sum *= 3;
        for (var i = length - 2; i >= 0; i -= 2) {
          var digit = s.charAt(i).charCodeAt(0) - 48;
          if (digit < 0 || digit > 9)
            throw new FormatException_default();
          sum += digit;
        }
        return (1e3 - sum) % 10;
      }, UPCEANReader2.decodeEnd = function(row, endStart) {
        return UPCEANReader2.findGuardPattern(row, endStart, !1, UPCEANReader2.START_END_PATTERN, new Int32Array(UPCEANReader2.START_END_PATTERN.length).fill(0));
      }, UPCEANReader2;
    })(AbstractUPCEANReader_default)
  ), UPCEANReader_default = UPCEANReader;

  // ../tools/node_modules/@zxing/library/esm/core/oned/EAN13Reader.js
  var __extends11 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), __values4 = function(o) {
    var s = typeof Symbol == "function" && Symbol.iterator, m = s && o[s], i = 0;
    if (m) return m.call(o);
    if (o && typeof o.length == "number") return {
      next: function() {
        return o && i >= o.length && (o = void 0), { value: o && o[i++], done: !o };
      }
    };
    throw new TypeError(s ? "Object is not iterable." : "Symbol.iterator is not defined.");
  }, EAN13Reader = (
    /** @class */
    (function(_super) {
      __extends11(EAN13Reader2, _super);
      function EAN13Reader2() {
        var _this = _super.call(this) || this;
        return _this.decodeMiddleCounters = Int32Array.from([0, 0, 0, 0]), _this;
      }
      return EAN13Reader2.prototype.decodeMiddle = function(row, startRange, resultString) {
        var e_1, _a, e_2, _b, counters = this.decodeMiddleCounters;
        counters[0] = 0, counters[1] = 0, counters[2] = 0, counters[3] = 0;
        for (var end = row.getSize(), rowOffset = startRange[1], lgPatternFound = 0, x = 0; x < 6 && rowOffset < end; x++) {
          var bestMatch = UPCEANReader_default.decodeDigit(row, counters, rowOffset, UPCEANReader_default.L_AND_G_PATTERNS);
          resultString += String.fromCharCode(48 + bestMatch % 10);
          try {
            for (var counters_1 = (e_1 = void 0, __values4(counters)), counters_1_1 = counters_1.next(); !counters_1_1.done; counters_1_1 = counters_1.next()) {
              var counter = counters_1_1.value;
              rowOffset += counter;
            }
          } catch (e_1_1) {
            e_1 = { error: e_1_1 };
          } finally {
            try {
              counters_1_1 && !counters_1_1.done && (_a = counters_1.return) && _a.call(counters_1);
            } finally {
              if (e_1) throw e_1.error;
            }
          }
          bestMatch >= 10 && (lgPatternFound |= 1 << 5 - x);
        }
        resultString = EAN13Reader2.determineFirstDigit(resultString, lgPatternFound);
        var middleRange = UPCEANReader_default.findGuardPattern(row, rowOffset, !0, UPCEANReader_default.MIDDLE_PATTERN, new Int32Array(UPCEANReader_default.MIDDLE_PATTERN.length).fill(0));
        rowOffset = middleRange[1];
        for (var x = 0; x < 6 && rowOffset < end; x++) {
          var bestMatch = UPCEANReader_default.decodeDigit(row, counters, rowOffset, UPCEANReader_default.L_PATTERNS);
          resultString += String.fromCharCode(48 + bestMatch);
          try {
            for (var counters_2 = (e_2 = void 0, __values4(counters)), counters_2_1 = counters_2.next(); !counters_2_1.done; counters_2_1 = counters_2.next()) {
              var counter = counters_2_1.value;
              rowOffset += counter;
            }
          } catch (e_2_1) {
            e_2 = { error: e_2_1 };
          } finally {
            try {
              counters_2_1 && !counters_2_1.done && (_b = counters_2.return) && _b.call(counters_2);
            } finally {
              if (e_2) throw e_2.error;
            }
          }
        }
        return { rowOffset, resultString };
      }, EAN13Reader2.prototype.getBarcodeFormat = function() {
        return BarcodeFormat_default.EAN_13;
      }, EAN13Reader2.determineFirstDigit = function(resultString, lgPatternFound) {
        for (var d = 0; d < 10; d++)
          if (lgPatternFound === this.FIRST_DIGIT_ENCODINGS[d])
            return resultString = String.fromCharCode(48 + d) + resultString, resultString;
        throw new NotFoundException_default();
      }, EAN13Reader2.FIRST_DIGIT_ENCODINGS = [0, 11, 13, 14, 19, 25, 28, 21, 22, 26], EAN13Reader2;
    })(UPCEANReader_default)
  ), EAN13Reader_default = EAN13Reader;

  // ../tools/node_modules/@zxing/library/esm/core/oned/EAN8Reader.js
  var __extends12 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), __values5 = function(o) {
    var s = typeof Symbol == "function" && Symbol.iterator, m = s && o[s], i = 0;
    if (m) return m.call(o);
    if (o && typeof o.length == "number") return {
      next: function() {
        return o && i >= o.length && (o = void 0), { value: o && o[i++], done: !o };
      }
    };
    throw new TypeError(s ? "Object is not iterable." : "Symbol.iterator is not defined.");
  }, EAN8Reader = (
    /** @class */
    (function(_super) {
      __extends12(EAN8Reader2, _super);
      function EAN8Reader2() {
        var _this = _super.call(this) || this;
        return _this.decodeMiddleCounters = Int32Array.from([0, 0, 0, 0]), _this;
      }
      return EAN8Reader2.prototype.decodeMiddle = function(row, startRange, resultString) {
        var e_1, _a, e_2, _b, counters = this.decodeMiddleCounters;
        counters[0] = 0, counters[1] = 0, counters[2] = 0, counters[3] = 0;
        for (var end = row.getSize(), rowOffset = startRange[1], x = 0; x < 4 && rowOffset < end; x++) {
          var bestMatch = UPCEANReader_default.decodeDigit(row, counters, rowOffset, UPCEANReader_default.L_PATTERNS);
          resultString += String.fromCharCode(48 + bestMatch);
          try {
            for (var counters_1 = (e_1 = void 0, __values5(counters)), counters_1_1 = counters_1.next(); !counters_1_1.done; counters_1_1 = counters_1.next()) {
              var counter = counters_1_1.value;
              rowOffset += counter;
            }
          } catch (e_1_1) {
            e_1 = { error: e_1_1 };
          } finally {
            try {
              counters_1_1 && !counters_1_1.done && (_a = counters_1.return) && _a.call(counters_1);
            } finally {
              if (e_1) throw e_1.error;
            }
          }
        }
        var middleRange = UPCEANReader_default.findGuardPattern(row, rowOffset, !0, UPCEANReader_default.MIDDLE_PATTERN, new Int32Array(UPCEANReader_default.MIDDLE_PATTERN.length).fill(0));
        rowOffset = middleRange[1];
        for (var x = 0; x < 4 && rowOffset < end; x++) {
          var bestMatch = UPCEANReader_default.decodeDigit(row, counters, rowOffset, UPCEANReader_default.L_PATTERNS);
          resultString += String.fromCharCode(48 + bestMatch);
          try {
            for (var counters_2 = (e_2 = void 0, __values5(counters)), counters_2_1 = counters_2.next(); !counters_2_1.done; counters_2_1 = counters_2.next()) {
              var counter = counters_2_1.value;
              rowOffset += counter;
            }
          } catch (e_2_1) {
            e_2 = { error: e_2_1 };
          } finally {
            try {
              counters_2_1 && !counters_2_1.done && (_b = counters_2.return) && _b.call(counters_2);
            } finally {
              if (e_2) throw e_2.error;
            }
          }
        }
        return { rowOffset, resultString };
      }, EAN8Reader2.prototype.getBarcodeFormat = function() {
        return BarcodeFormat_default.EAN_8;
      }, EAN8Reader2;
    })(UPCEANReader_default)
  ), EAN8Reader_default = EAN8Reader;

  // ../tools/node_modules/@zxing/library/esm/core/oned/UPCAReader.js
  var __extends13 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), __read2 = function(o, n) {
    var m = typeof Symbol == "function" && o[Symbol.iterator];
    if (!m) return o;
    var i = m.call(o), r, ar = [], e;
    try {
      for (; (n === void 0 || n-- > 0) && !(r = i.next()).done; ) ar.push(r.value);
    } catch (error) {
      e = { error };
    } finally {
      try {
        r && !r.done && (m = i.return) && m.call(i);
      } finally {
        if (e) throw e.error;
      }
    }
    return ar;
  }, __spreadArray2 = function(to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++)
      (ar || !(i in from)) && (ar || (ar = Array.prototype.slice.call(from, 0, i)), ar[i] = from[i]);
    return to.concat(ar || Array.prototype.slice.call(from));
  }, UPCAReader = (
    /** @class */
    (function(_super) {
      __extends13(UPCAReader2, _super);
      function UPCAReader2() {
        var _this = _super.apply(this, __spreadArray2([], __read2(arguments), !1)) || this;
        return _this.ean13Reader = new EAN13Reader_default(), _this;
      }
      return UPCAReader2.prototype.getBarcodeFormat = function() {
        return BarcodeFormat_default.UPC_A;
      }, UPCAReader2.prototype.decode = function(image, hints) {
        return this.maybeReturnResult(this.ean13Reader.decode(image));
      }, UPCAReader2.prototype.decodeRow = function(rowNumber, row, hints) {
        return this.maybeReturnResult(this.ean13Reader.decodeRow(rowNumber, row, hints));
      }, UPCAReader2.prototype.decodeMiddle = function(row, startRange, resultString) {
        return this.ean13Reader.decodeMiddle(row, startRange, resultString);
      }, UPCAReader2.prototype.maybeReturnResult = function(result) {
        var text = result.getText();
        if (text.charAt(0) === "0") {
          var upcaResult = new Result_default(text.substring(1), null, null, result.getResultPoints(), BarcodeFormat_default.UPC_A);
          return result.getResultMetadata() != null && upcaResult.putAllMetadata(result.getResultMetadata()), upcaResult;
        } else
          throw new NotFoundException_default();
      }, UPCAReader2.prototype.reset = function() {
        this.ean13Reader.reset();
      }, UPCAReader2;
    })(UPCEANReader_default)
  ), UPCAReader_default = UPCAReader;

  // ../tools/node_modules/@zxing/library/esm/core/common/CharacterSetECI.js
  var __values6 = function(o) {
    var s = typeof Symbol == "function" && Symbol.iterator, m = s && o[s], i = 0;
    if (m) return m.call(o);
    if (o && typeof o.length == "number") return {
      next: function() {
        return o && i >= o.length && (o = void 0), { value: o && o[i++], done: !o };
      }
    };
    throw new TypeError(s ? "Object is not iterable." : "Symbol.iterator is not defined.");
  }, CharacterSetValueIdentifiers;
  (function(CharacterSetValueIdentifiers2) {
    CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.Cp437 = 0] = "Cp437", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.ISO8859_1 = 1] = "ISO8859_1", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.ISO8859_2 = 2] = "ISO8859_2", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.ISO8859_3 = 3] = "ISO8859_3", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.ISO8859_4 = 4] = "ISO8859_4", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.ISO8859_5 = 5] = "ISO8859_5", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.ISO8859_6 = 6] = "ISO8859_6", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.ISO8859_7 = 7] = "ISO8859_7", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.ISO8859_8 = 8] = "ISO8859_8", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.ISO8859_9 = 9] = "ISO8859_9", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.ISO8859_10 = 10] = "ISO8859_10", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.ISO8859_11 = 11] = "ISO8859_11", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.ISO8859_13 = 12] = "ISO8859_13", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.ISO8859_14 = 13] = "ISO8859_14", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.ISO8859_15 = 14] = "ISO8859_15", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.ISO8859_16 = 15] = "ISO8859_16", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.SJIS = 16] = "SJIS", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.Cp1250 = 17] = "Cp1250", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.Cp1251 = 18] = "Cp1251", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.Cp1252 = 19] = "Cp1252", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.Cp1256 = 20] = "Cp1256", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.UnicodeBigUnmarked = 21] = "UnicodeBigUnmarked", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.UTF8 = 22] = "UTF8", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.ASCII = 23] = "ASCII", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.Big5 = 24] = "Big5", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.GB18030 = 25] = "GB18030", CharacterSetValueIdentifiers2[CharacterSetValueIdentifiers2.EUC_KR = 26] = "EUC_KR";
  })(CharacterSetValueIdentifiers || (CharacterSetValueIdentifiers = {}));
  var CharacterSetECI = (
    /** @class */
    (function() {
      function CharacterSetECI2(valueIdentifier, valuesParam, name) {
        for (var e_1, _a, otherEncodingNames = [], _i = 3; _i < arguments.length; _i++)
          otherEncodingNames[_i - 3] = arguments[_i];
        this.valueIdentifier = valueIdentifier, this.name = name, typeof valuesParam == "number" ? this.values = Int32Array.from([valuesParam]) : this.values = valuesParam, this.otherEncodingNames = otherEncodingNames, CharacterSetECI2.VALUE_IDENTIFIER_TO_ECI.set(valueIdentifier, this), CharacterSetECI2.NAME_TO_ECI.set(name, this);
        for (var values = this.values, i = 0, length_1 = values.length; i !== length_1; i++) {
          var v = values[i];
          CharacterSetECI2.VALUES_TO_ECI.set(v, this);
        }
        try {
          for (var otherEncodingNames_1 = __values6(otherEncodingNames), otherEncodingNames_1_1 = otherEncodingNames_1.next(); !otherEncodingNames_1_1.done; otherEncodingNames_1_1 = otherEncodingNames_1.next()) {
            var otherName = otherEncodingNames_1_1.value;
            CharacterSetECI2.NAME_TO_ECI.set(otherName, this);
          }
        } catch (e_1_1) {
          e_1 = { error: e_1_1 };
        } finally {
          try {
            otherEncodingNames_1_1 && !otherEncodingNames_1_1.done && (_a = otherEncodingNames_1.return) && _a.call(otherEncodingNames_1);
          } finally {
            if (e_1) throw e_1.error;
          }
        }
      }
      return CharacterSetECI2.prototype.getValueIdentifier = function() {
        return this.valueIdentifier;
      }, CharacterSetECI2.prototype.getName = function() {
        return this.name;
      }, CharacterSetECI2.prototype.getValue = function() {
        return this.values[0];
      }, CharacterSetECI2.getCharacterSetECIByValue = function(value) {
        if (value < 0 || value >= 900)
          throw new FormatException_default("incorect value");
        var characterSet = CharacterSetECI2.VALUES_TO_ECI.get(value);
        if (characterSet === void 0)
          throw new FormatException_default("incorect value");
        return characterSet;
      }, CharacterSetECI2.getCharacterSetECIByName = function(name) {
        var characterSet = CharacterSetECI2.NAME_TO_ECI.get(name);
        if (characterSet === void 0)
          throw new FormatException_default("incorect value");
        return characterSet;
      }, CharacterSetECI2.prototype.equals = function(o) {
        if (!(o instanceof CharacterSetECI2))
          return !1;
        var other = o;
        return this.getName() === other.getName();
      }, CharacterSetECI2.VALUE_IDENTIFIER_TO_ECI = /* @__PURE__ */ new Map(), CharacterSetECI2.VALUES_TO_ECI = /* @__PURE__ */ new Map(), CharacterSetECI2.NAME_TO_ECI = /* @__PURE__ */ new Map(), CharacterSetECI2.Cp437 = new CharacterSetECI2(CharacterSetValueIdentifiers.Cp437, Int32Array.from([0, 2]), "Cp437"), CharacterSetECI2.ISO8859_1 = new CharacterSetECI2(CharacterSetValueIdentifiers.ISO8859_1, Int32Array.from([1, 3]), "ISO-8859-1", "ISO88591", "ISO8859_1"), CharacterSetECI2.ISO8859_2 = new CharacterSetECI2(CharacterSetValueIdentifiers.ISO8859_2, 4, "ISO-8859-2", "ISO88592", "ISO8859_2"), CharacterSetECI2.ISO8859_3 = new CharacterSetECI2(CharacterSetValueIdentifiers.ISO8859_3, 5, "ISO-8859-3", "ISO88593", "ISO8859_3"), CharacterSetECI2.ISO8859_4 = new CharacterSetECI2(CharacterSetValueIdentifiers.ISO8859_4, 6, "ISO-8859-4", "ISO88594", "ISO8859_4"), CharacterSetECI2.ISO8859_5 = new CharacterSetECI2(CharacterSetValueIdentifiers.ISO8859_5, 7, "ISO-8859-5", "ISO88595", "ISO8859_5"), CharacterSetECI2.ISO8859_6 = new CharacterSetECI2(CharacterSetValueIdentifiers.ISO8859_6, 8, "ISO-8859-6", "ISO88596", "ISO8859_6"), CharacterSetECI2.ISO8859_7 = new CharacterSetECI2(CharacterSetValueIdentifiers.ISO8859_7, 9, "ISO-8859-7", "ISO88597", "ISO8859_7"), CharacterSetECI2.ISO8859_8 = new CharacterSetECI2(CharacterSetValueIdentifiers.ISO8859_8, 10, "ISO-8859-8", "ISO88598", "ISO8859_8"), CharacterSetECI2.ISO8859_9 = new CharacterSetECI2(CharacterSetValueIdentifiers.ISO8859_9, 11, "ISO-8859-9", "ISO88599", "ISO8859_9"), CharacterSetECI2.ISO8859_10 = new CharacterSetECI2(CharacterSetValueIdentifiers.ISO8859_10, 12, "ISO-8859-10", "ISO885910", "ISO8859_10"), CharacterSetECI2.ISO8859_11 = new CharacterSetECI2(CharacterSetValueIdentifiers.ISO8859_11, 13, "ISO-8859-11", "ISO885911", "ISO8859_11"), CharacterSetECI2.ISO8859_13 = new CharacterSetECI2(CharacterSetValueIdentifiers.ISO8859_13, 15, "ISO-8859-13", "ISO885913", "ISO8859_13"), CharacterSetECI2.ISO8859_14 = new CharacterSetECI2(CharacterSetValueIdentifiers.ISO8859_14, 16, "ISO-8859-14", "ISO885914", "ISO8859_14"), CharacterSetECI2.ISO8859_15 = new CharacterSetECI2(CharacterSetValueIdentifiers.ISO8859_15, 17, "ISO-8859-15", "ISO885915", "ISO8859_15"), CharacterSetECI2.ISO8859_16 = new CharacterSetECI2(CharacterSetValueIdentifiers.ISO8859_16, 18, "ISO-8859-16", "ISO885916", "ISO8859_16"), CharacterSetECI2.SJIS = new CharacterSetECI2(CharacterSetValueIdentifiers.SJIS, 20, "SJIS", "Shift_JIS"), CharacterSetECI2.Cp1250 = new CharacterSetECI2(CharacterSetValueIdentifiers.Cp1250, 21, "Cp1250", "windows-1250"), CharacterSetECI2.Cp1251 = new CharacterSetECI2(CharacterSetValueIdentifiers.Cp1251, 22, "Cp1251", "windows-1251"), CharacterSetECI2.Cp1252 = new CharacterSetECI2(CharacterSetValueIdentifiers.Cp1252, 23, "Cp1252", "windows-1252"), CharacterSetECI2.Cp1256 = new CharacterSetECI2(CharacterSetValueIdentifiers.Cp1256, 24, "Cp1256", "windows-1256"), CharacterSetECI2.UnicodeBigUnmarked = new CharacterSetECI2(CharacterSetValueIdentifiers.UnicodeBigUnmarked, 25, "UnicodeBigUnmarked", "UTF-16BE", "UnicodeBig"), CharacterSetECI2.UTF8 = new CharacterSetECI2(CharacterSetValueIdentifiers.UTF8, 26, "UTF8", "UTF-8"), CharacterSetECI2.ASCII = new CharacterSetECI2(CharacterSetValueIdentifiers.ASCII, Int32Array.from([27, 170]), "ASCII", "US-ASCII"), CharacterSetECI2.Big5 = new CharacterSetECI2(CharacterSetValueIdentifiers.Big5, 28, "Big5"), CharacterSetECI2.GB18030 = new CharacterSetECI2(CharacterSetValueIdentifiers.GB18030, 29, "GB18030", "GB2312", "EUC_CN", "GBK"), CharacterSetECI2.EUC_KR = new CharacterSetECI2(CharacterSetValueIdentifiers.EUC_KR, 30, "EUC_KR", "EUC-KR"), CharacterSetECI2;
    })()
  ), CharacterSetECI_default = CharacterSetECI;

  // ../tools/node_modules/@zxing/library/esm/core/UnsupportedOperationException.js
  var __extends14 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), UnsupportedOperationException = (
    /** @class */
    (function(_super) {
      __extends14(UnsupportedOperationException2, _super);
      function UnsupportedOperationException2() {
        return _super !== null && _super.apply(this, arguments) || this;
      }
      return UnsupportedOperationException2.kind = "UnsupportedOperationException", UnsupportedOperationException2;
    })(Exception_default)
  ), UnsupportedOperationException_default = UnsupportedOperationException;

  // ../tools/node_modules/@zxing/library/esm/core/util/StringEncoding.js
  var StringEncoding = (
    /** @class */
    (function() {
      function StringEncoding2() {
      }
      return StringEncoding2.decode = function(bytes, encoding) {
        var encodingName = this.encodingName(encoding);
        return this.customDecoder ? this.customDecoder(bytes, encodingName) : typeof TextDecoder > "u" || this.shouldDecodeOnFallback(encodingName) ? this.decodeFallback(bytes, encodingName) : new TextDecoder(encodingName).decode(bytes);
      }, StringEncoding2.shouldDecodeOnFallback = function(encodingName) {
        return !1;
      }, StringEncoding2.encode = function(s, encoding) {
        var encodingName = this.encodingName(encoding);
        return this.customEncoder ? this.customEncoder(s, encodingName) : typeof TextEncoder > "u" ? this.encodeFallback(s) : new TextEncoder().encode(s);
      }, StringEncoding2.isBrowser = function() {
        return typeof window < "u" && {}.toString.call(window) === "[object Window]";
      }, StringEncoding2.encodingName = function(encoding) {
        return typeof encoding == "string" ? encoding : encoding.getName();
      }, StringEncoding2.encodingCharacterSet = function(encoding) {
        return encoding instanceof CharacterSetECI_default ? encoding : CharacterSetECI_default.getCharacterSetECIByName(encoding);
      }, StringEncoding2.decodeFallback = function(bytes, encoding) {
        var characterSet = this.encodingCharacterSet(encoding);
        if (StringEncoding2.isDecodeFallbackSupported(characterSet)) {
          for (var s = "", i = 0, length_1 = bytes.length; i < length_1; i++) {
            var h = bytes[i].toString(16);
            h.length < 2 && (h = "0" + h), s += "%" + h;
          }
          return decodeURIComponent(s);
        }
        if (characterSet.equals(CharacterSetECI_default.UnicodeBigUnmarked))
          return String.fromCharCode.apply(null, Array.from(new Uint16Array(bytes.buffer)));
        throw new UnsupportedOperationException_default("Encoding ".concat(this.encodingName(encoding), " not supported by fallback."));
      }, StringEncoding2.isDecodeFallbackSupported = function(characterSet) {
        return characterSet.equals(CharacterSetECI_default.UTF8) || characterSet.equals(CharacterSetECI_default.ISO8859_1) || characterSet.equals(CharacterSetECI_default.ASCII);
      }, StringEncoding2.encodeFallback = function(s) {
        for (var encodedURIstring = btoa(unescape(encodeURIComponent(s))), charList = encodedURIstring.split(""), uintArray = [], i = 0; i < charList.length; i++)
          uintArray.push(charList[i].charCodeAt(0));
        return new Uint8Array(uintArray);
      }, StringEncoding2;
    })()
  ), StringEncoding_default = StringEncoding;

  // ../tools/node_modules/@zxing/library/esm/core/common/StringUtils.js
  var StringUtils = (
    /** @class */
    (function() {
      function StringUtils2() {
      }
      return StringUtils2.castAsNonUtf8Char = function(code, encoding) {
        encoding === void 0 && (encoding = null);
        var e = encoding ? encoding.getName() : this.ISO88591;
        return StringEncoding_default.decode(new Uint8Array([code]), e);
      }, StringUtils2.guessEncoding = function(bytes, hints) {
        if (hints != null && hints.get(DecodeHintType_default.CHARACTER_SET) !== void 0)
          return hints.get(DecodeHintType_default.CHARACTER_SET).toString();
        for (var length = bytes.length, canBeISO88591 = !0, canBeShiftJIS = !0, canBeUTF8 = !0, utf8BytesLeft = 0, utf2BytesChars = 0, utf3BytesChars = 0, utf4BytesChars = 0, sjisBytesLeft = 0, sjisKatakanaChars = 0, sjisCurKatakanaWordLength = 0, sjisCurDoubleBytesWordLength = 0, sjisMaxKatakanaWordLength = 0, sjisMaxDoubleBytesWordLength = 0, isoHighOther = 0, utf8bom = bytes.length > 3 && bytes[0] === /*(byte) */
        239 && bytes[1] === /*(byte) */
        187 && bytes[2] === /*(byte) */
        191, i = 0; i < length && (canBeISO88591 || canBeShiftJIS || canBeUTF8); i++) {
          var value = bytes[i] & 255;
          canBeUTF8 && (utf8BytesLeft > 0 ? (value & 128) === 0 ? canBeUTF8 = !1 : utf8BytesLeft-- : (value & 128) !== 0 && ((value & 64) === 0 ? canBeUTF8 = !1 : (utf8BytesLeft++, (value & 32) === 0 ? utf2BytesChars++ : (utf8BytesLeft++, (value & 16) === 0 ? utf3BytesChars++ : (utf8BytesLeft++, (value & 8) === 0 ? utf4BytesChars++ : canBeUTF8 = !1))))), canBeISO88591 && (value > 127 && value < 160 ? canBeISO88591 = !1 : value > 159 && (value < 192 || value === 215 || value === 247) && isoHighOther++), canBeShiftJIS && (sjisBytesLeft > 0 ? value < 64 || value === 127 || value > 252 ? canBeShiftJIS = !1 : sjisBytesLeft-- : value === 128 || value === 160 || value > 239 ? canBeShiftJIS = !1 : value > 160 && value < 224 ? (sjisKatakanaChars++, sjisCurDoubleBytesWordLength = 0, sjisCurKatakanaWordLength++, sjisCurKatakanaWordLength > sjisMaxKatakanaWordLength && (sjisMaxKatakanaWordLength = sjisCurKatakanaWordLength)) : value > 127 ? (sjisBytesLeft++, sjisCurKatakanaWordLength = 0, sjisCurDoubleBytesWordLength++, sjisCurDoubleBytesWordLength > sjisMaxDoubleBytesWordLength && (sjisMaxDoubleBytesWordLength = sjisCurDoubleBytesWordLength)) : (sjisCurKatakanaWordLength = 0, sjisCurDoubleBytesWordLength = 0));
        }
        return canBeUTF8 && utf8BytesLeft > 0 && (canBeUTF8 = !1), canBeShiftJIS && sjisBytesLeft > 0 && (canBeShiftJIS = !1), canBeUTF8 && (utf8bom || utf2BytesChars + utf3BytesChars + utf4BytesChars > 0) ? StringUtils2.UTF8 : canBeShiftJIS && (StringUtils2.ASSUME_SHIFT_JIS || sjisMaxKatakanaWordLength >= 3 || sjisMaxDoubleBytesWordLength >= 3) ? StringUtils2.SHIFT_JIS : canBeISO88591 && canBeShiftJIS ? sjisMaxKatakanaWordLength === 2 && sjisKatakanaChars === 2 || isoHighOther * 10 >= length ? StringUtils2.SHIFT_JIS : StringUtils2.ISO88591 : canBeISO88591 ? StringUtils2.ISO88591 : canBeShiftJIS ? StringUtils2.SHIFT_JIS : canBeUTF8 ? StringUtils2.UTF8 : StringUtils2.PLATFORM_DEFAULT_ENCODING;
      }, StringUtils2.format = function(append) {
        for (var args = [], _i = 1; _i < arguments.length; _i++)
          args[_i - 1] = arguments[_i];
        var i = -1;
        function callback(exp, p0, p1, p2, p3, p4) {
          if (exp === "%%")
            return "%";
          if (args[++i] !== void 0) {
            exp = p2 ? parseInt(p2.substr(1)) : void 0;
            var base = p3 ? parseInt(p3.substr(1)) : void 0, val;
            switch (p4) {
              case "s":
                val = args[i];
                break;
              case "c":
                val = args[i][0];
                break;
              case "f":
                val = parseFloat(args[i]).toFixed(exp);
                break;
              case "p":
                val = parseFloat(args[i]).toPrecision(exp);
                break;
              case "e":
                val = parseFloat(args[i]).toExponential(exp);
                break;
              case "x":
                val = parseInt(args[i]).toString(base || 16);
                break;
              case "d":
                val = parseFloat(parseInt(args[i], base || 10).toPrecision(exp)).toFixed(0);
                break;
            }
            val = typeof val == "object" ? JSON.stringify(val) : (+val).toString(base);
            for (var size = parseInt(p1), ch = p1 && p1[0] + "" == "0" ? "0" : " "; val.length < size; )
              val = p0 !== void 0 ? val + ch : ch + val;
            return val;
          }
        }
        var regex = /%(-)?(0?[0-9]+)?([.][0-9]+)?([#][0-9]+)?([scfpexd%])/g;
        return append.replace(regex, callback);
      }, StringUtils2.getBytes = function(str, encoding) {
        return StringEncoding_default.encode(str, encoding);
      }, StringUtils2.getCharCode = function(str, index) {
        return index === void 0 && (index = 0), str.charCodeAt(index);
      }, StringUtils2.getCharAt = function(charCode) {
        return String.fromCharCode(charCode);
      }, StringUtils2.SHIFT_JIS = CharacterSetECI_default.SJIS.getName(), StringUtils2.GB2312 = "GB2312", StringUtils2.ISO88591 = CharacterSetECI_default.ISO8859_1.getName(), StringUtils2.EUC_JP = "EUC_JP", StringUtils2.UTF8 = CharacterSetECI_default.UTF8.getName(), StringUtils2.PLATFORM_DEFAULT_ENCODING = StringUtils2.UTF8, StringUtils2.ASSUME_SHIFT_JIS = !1, StringUtils2;
    })()
  ), StringUtils_default = StringUtils;

  // ../tools/node_modules/@zxing/library/esm/core/util/StringBuilder.js
  var StringBuilder = (
    /** @class */
    (function() {
      function StringBuilder2(value) {
        value === void 0 && (value = ""), this.value = value;
      }
      return StringBuilder2.prototype.enableDecoding = function(encoding) {
        return this.encoding = encoding, this;
      }, StringBuilder2.prototype.append = function(s) {
        return typeof s == "string" ? this.value += s.toString() : this.encoding ? this.value += StringUtils_default.castAsNonUtf8Char(s, this.encoding) : this.value += String.fromCharCode(s), this;
      }, StringBuilder2.prototype.appendChars = function(str, offset, len) {
        for (var i = offset; offset < offset + len; i++)
          this.append(str[i]);
        return this;
      }, StringBuilder2.prototype.length = function() {
        return this.value.length;
      }, StringBuilder2.prototype.charAt = function(n) {
        return this.value.charAt(n);
      }, StringBuilder2.prototype.deleteCharAt = function(n) {
        this.value = this.value.substr(0, n) + this.value.substring(n + 1);
      }, StringBuilder2.prototype.setCharAt = function(n, c) {
        this.value = this.value.substr(0, n) + c + this.value.substr(n + 1);
      }, StringBuilder2.prototype.substring = function(start, end) {
        return this.value.substring(start, end);
      }, StringBuilder2.prototype.setLengthToZero = function() {
        this.value = "";
      }, StringBuilder2.prototype.toString = function() {
        return this.value;
      }, StringBuilder2.prototype.insert = function(n, c) {
        this.value = this.value.substring(0, n) + c + this.value.substring(n);
      }, StringBuilder2;
    })()
  ), StringBuilder_default = StringBuilder;

  // ../tools/node_modules/@zxing/library/esm/core/oned/UPCEReader.js
  var __extends15 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), __values7 = function(o) {
    var s = typeof Symbol == "function" && Symbol.iterator, m = s && o[s], i = 0;
    if (m) return m.call(o);
    if (o && typeof o.length == "number") return {
      next: function() {
        return o && i >= o.length && (o = void 0), { value: o && o[i++], done: !o };
      }
    };
    throw new TypeError(s ? "Object is not iterable." : "Symbol.iterator is not defined.");
  }, UPCEReader = (
    /** @class */
    (function(_super) {
      __extends15(UPCEReader2, _super);
      function UPCEReader2() {
        var _this = _super.call(this) || this;
        return _this.decodeMiddleCounters = new Int32Array(4), _this;
      }
      return UPCEReader2.prototype.decodeMiddle = function(row, startRange, result) {
        var e_1, _a, counters = this.decodeMiddleCounters.map(function(x2) {
          return x2;
        });
        counters[0] = 0, counters[1] = 0, counters[2] = 0, counters[3] = 0;
        for (var end = row.getSize(), rowOffset = startRange[1], lgPatternFound = 0, x = 0; x < 6 && rowOffset < end; x++) {
          var bestMatch = UPCEReader2.decodeDigit(row, counters, rowOffset, UPCEReader2.L_AND_G_PATTERNS);
          result += String.fromCharCode(48 + bestMatch % 10);
          try {
            for (var counters_1 = (e_1 = void 0, __values7(counters)), counters_1_1 = counters_1.next(); !counters_1_1.done; counters_1_1 = counters_1.next()) {
              var counter = counters_1_1.value;
              rowOffset += counter;
            }
          } catch (e_1_1) {
            e_1 = { error: e_1_1 };
          } finally {
            try {
              counters_1_1 && !counters_1_1.done && (_a = counters_1.return) && _a.call(counters_1);
            } finally {
              if (e_1) throw e_1.error;
            }
          }
          bestMatch >= 10 && (lgPatternFound |= 1 << 5 - x);
        }
        return UPCEReader2.determineNumSysAndCheckDigit(new StringBuilder_default(result), lgPatternFound), rowOffset;
      }, UPCEReader2.prototype.decodeEnd = function(row, endStart) {
        return UPCEReader2.findGuardPatternWithoutCounters(row, endStart, !0, UPCEReader2.MIDDLE_END_PATTERN);
      }, UPCEReader2.prototype.checkChecksum = function(s) {
        return UPCEANReader_default.checkChecksum(UPCEReader2.convertUPCEtoUPCA(s));
      }, UPCEReader2.determineNumSysAndCheckDigit = function(resultString, lgPatternFound) {
        for (var numSys = 0; numSys <= 1; numSys++)
          for (var d = 0; d < 10; d++)
            if (lgPatternFound === this.NUMSYS_AND_CHECK_DIGIT_PATTERNS[numSys][d]) {
              resultString.insert(
                0,
                /*(char)*/
                "0" + numSys
              ), resultString.append(
                /*(char)*/
                "0" + d
              );
              return;
            }
        throw NotFoundException_default.getNotFoundInstance();
      }, UPCEReader2.prototype.getBarcodeFormat = function() {
        return BarcodeFormat_default.UPC_E;
      }, UPCEReader2.convertUPCEtoUPCA = function(upce) {
        var upceChars = upce.slice(1, 7).split("").map(function(x) {
          return x.charCodeAt(0);
        }), result = new StringBuilder_default(
          /*12*/
        );
        result.append(upce.charAt(0));
        var lastChar = upceChars[5];
        switch (lastChar) {
          case 0:
          case 1:
          case 2:
            result.appendChars(upceChars, 0, 2), result.append(lastChar), result.append("0000"), result.appendChars(upceChars, 2, 3);
            break;
          case 3:
            result.appendChars(upceChars, 0, 3), result.append("00000"), result.appendChars(upceChars, 3, 2);
            break;
          case 4:
            result.appendChars(upceChars, 0, 4), result.append("00000"), result.append(upceChars[4]);
            break;
          default:
            result.appendChars(upceChars, 0, 5), result.append("0000"), result.append(lastChar);
            break;
        }
        return upce.length >= 8 && result.append(upce.charAt(7)), result.toString();
      }, UPCEReader2.MIDDLE_END_PATTERN = Int32Array.from([1, 1, 1, 1, 1, 1]), UPCEReader2.NUMSYS_AND_CHECK_DIGIT_PATTERNS = [
        Int32Array.from([56, 52, 50, 49, 44, 38, 35, 42, 41, 37]),
        Int32Array.from([7, 11, 13, 14, 19, 25, 28, 21, 22, 1])
      ], UPCEReader2;
    })(UPCEANReader_default)
  ), UPCEReader_default = UPCEReader;

  // ../tools/node_modules/@zxing/library/esm/core/oned/MultiFormatUPCEANReader.js
  var __extends16 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), __values8 = function(o) {
    var s = typeof Symbol == "function" && Symbol.iterator, m = s && o[s], i = 0;
    if (m) return m.call(o);
    if (o && typeof o.length == "number") return {
      next: function() {
        return o && i >= o.length && (o = void 0), { value: o && o[i++], done: !o };
      }
    };
    throw new TypeError(s ? "Object is not iterable." : "Symbol.iterator is not defined.");
  }, MultiFormatUPCEANReader = (
    /** @class */
    (function(_super) {
      __extends16(MultiFormatUPCEANReader2, _super);
      function MultiFormatUPCEANReader2(hints) {
        var _this = _super.call(this) || this, possibleFormats = hints == null ? null : hints.get(DecodeHintType_default.POSSIBLE_FORMATS), readers = [];
        return possibleFormats != null && (possibleFormats.indexOf(BarcodeFormat_default.EAN_13) > -1 && readers.push(new EAN13Reader_default()), possibleFormats.indexOf(BarcodeFormat_default.UPC_A) > -1 && readers.push(new UPCAReader_default()), possibleFormats.indexOf(BarcodeFormat_default.EAN_8) > -1 && readers.push(new EAN8Reader_default()), possibleFormats.indexOf(BarcodeFormat_default.UPC_E) > -1 && readers.push(new UPCEReader_default())), readers.length === 0 && (readers.push(new EAN13Reader_default()), readers.push(new UPCAReader_default()), readers.push(new EAN8Reader_default()), readers.push(new UPCEReader_default())), _this.readers = readers, _this;
      }
      return MultiFormatUPCEANReader2.prototype.decodeRow = function(rowNumber, row, hints) {
        var e_1, _a;
        try {
          for (var _b = __values8(this.readers), _c = _b.next(); !_c.done; _c = _b.next()) {
            var reader = _c.value;
            try {
              var result = reader.decodeRow(rowNumber, row, hints), ean13MayBeUPCA = result.getBarcodeFormat() === BarcodeFormat_default.EAN_13 && result.getText().charAt(0) === "0", possibleFormats = hints == null ? null : hints.get(DecodeHintType_default.POSSIBLE_FORMATS), canReturnUPCA = possibleFormats == null || possibleFormats.includes(BarcodeFormat_default.UPC_A);
              if (ean13MayBeUPCA && canReturnUPCA) {
                var rawBytes = result.getRawBytes(), resultUPCA = new Result_default(result.getText().substring(1), rawBytes, rawBytes ? rawBytes.length : null, result.getResultPoints(), BarcodeFormat_default.UPC_A);
                return resultUPCA.putAllMetadata(result.getResultMetadata()), resultUPCA;
              }
              return result;
            } catch {
            }
          }
        } catch (e_1_1) {
          e_1 = { error: e_1_1 };
        } finally {
          try {
            _c && !_c.done && (_a = _b.return) && _a.call(_b);
          } finally {
            if (e_1) throw e_1.error;
          }
        }
        throw new NotFoundException_default();
      }, MultiFormatUPCEANReader2.prototype.reset = function() {
        var e_2, _a;
        try {
          for (var _b = __values8(this.readers), _c = _b.next(); !_c.done; _c = _b.next()) {
            var reader = _c.value;
            reader.reset();
          }
        } catch (e_2_1) {
          e_2 = { error: e_2_1 };
        } finally {
          try {
            _c && !_c.done && (_a = _b.return) && _a.call(_b);
          } finally {
            if (e_2) throw e_2.error;
          }
        }
      }, MultiFormatUPCEANReader2;
    })(OneDReader_default)
  ), MultiFormatUPCEANReader_default = MultiFormatUPCEANReader;

  // ../tools/node_modules/@zxing/library/esm/core/LuminanceSource.js
  var LuminanceSource = (
    /** @class */
    (function() {
      function LuminanceSource2(width, height) {
        this.width = width, this.height = height;
      }
      return LuminanceSource2.prototype.getWidth = function() {
        return this.width;
      }, LuminanceSource2.prototype.getHeight = function() {
        return this.height;
      }, LuminanceSource2.prototype.isCropSupported = function() {
        return !1;
      }, LuminanceSource2.prototype.crop = function(left, top, width, height) {
        throw new UnsupportedOperationException_default("This luminance source does not support cropping.");
      }, LuminanceSource2.prototype.isRotateSupported = function() {
        return !1;
      }, LuminanceSource2.prototype.rotateCounterClockwise = function() {
        throw new UnsupportedOperationException_default("This luminance source does not support rotation by 90 degrees.");
      }, LuminanceSource2.prototype.rotateCounterClockwise45 = function() {
        throw new UnsupportedOperationException_default("This luminance source does not support rotation by 45 degrees.");
      }, LuminanceSource2.prototype.toString = function() {
        for (var row = new Uint8ClampedArray(this.width), result = new StringBuilder_default(), y = 0; y < this.height; y++) {
          for (var sourceRow = this.getRow(y, row), x = 0; x < this.width; x++) {
            var luminance = sourceRow[x] & 255, c = void 0;
            luminance < 64 ? c = "#" : luminance < 128 ? c = "+" : luminance < 192 ? c = "." : c = " ", result.append(c);
          }
          result.append(`
`);
        }
        return result.toString();
      }, LuminanceSource2;
    })()
  ), LuminanceSource_default = LuminanceSource;

  // ../tools/node_modules/@zxing/library/esm/core/InvertedLuminanceSource.js
  var __extends17 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), InvertedLuminanceSource = (
    /** @class */
    (function(_super) {
      __extends17(InvertedLuminanceSource2, _super);
      function InvertedLuminanceSource2(delegate) {
        var _this = _super.call(this, delegate.getWidth(), delegate.getHeight()) || this;
        return _this.delegate = delegate, _this;
      }
      return InvertedLuminanceSource2.prototype.getRow = function(y, row) {
        for (var sourceRow = this.delegate.getRow(y, row), width = this.getWidth(), i = 0; i < width; i++)
          sourceRow[i] = /*(byte)*/
          255 - (sourceRow[i] & 255);
        return sourceRow;
      }, InvertedLuminanceSource2.prototype.getMatrix = function() {
        for (var matrix = this.delegate.getMatrix(), length = this.getWidth() * this.getHeight(), invertedMatrix = new Uint8ClampedArray(length), i = 0; i < length; i++)
          invertedMatrix[i] = /*(byte)*/
          255 - (matrix[i] & 255);
        return invertedMatrix;
      }, InvertedLuminanceSource2.prototype.isCropSupported = function() {
        return this.delegate.isCropSupported();
      }, InvertedLuminanceSource2.prototype.crop = function(left, top, width, height) {
        return new InvertedLuminanceSource2(this.delegate.crop(left, top, width, height));
      }, InvertedLuminanceSource2.prototype.isRotateSupported = function() {
        return this.delegate.isRotateSupported();
      }, InvertedLuminanceSource2.prototype.invert = function() {
        return this.delegate;
      }, InvertedLuminanceSource2.prototype.rotateCounterClockwise = function() {
        return new InvertedLuminanceSource2(this.delegate.rotateCounterClockwise());
      }, InvertedLuminanceSource2.prototype.rotateCounterClockwise45 = function() {
        return new InvertedLuminanceSource2(this.delegate.rotateCounterClockwise45());
      }, InvertedLuminanceSource2;
    })(LuminanceSource_default)
  ), InvertedLuminanceSource_default = InvertedLuminanceSource;

  // ../tools/node_modules/@zxing/library/esm/core/RGBLuminanceSource.js
  var __extends18 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), RGBLuminanceSource = (
    /** @class */
    (function(_super) {
      __extends18(RGBLuminanceSource2, _super);
      function RGBLuminanceSource2(luminances, width, height, dataWidth, dataHeight, left, top) {
        var _this = _super.call(this, width, height) || this;
        if (_this.dataWidth = dataWidth, _this.dataHeight = dataHeight, _this.left = left, _this.top = top, luminances.BYTES_PER_ELEMENT === 4) {
          for (var size = width * height, luminancesUint8Array = new Uint8ClampedArray(size), offset = 0; offset < size; offset++) {
            var pixel = luminances[offset], r = pixel >> 16 & 255, g2 = pixel >> 7 & 510, b = pixel & 255;
            luminancesUint8Array[offset] = /*(byte) */
            (r + g2 + b) / 4 & 255;
          }
          _this.luminances = luminancesUint8Array;
        } else
          _this.luminances = luminances;
        if (dataWidth === void 0 && (_this.dataWidth = width), dataHeight === void 0 && (_this.dataHeight = height), left === void 0 && (_this.left = 0), top === void 0 && (_this.top = 0), _this.left + width > _this.dataWidth || _this.top + height > _this.dataHeight)
          throw new IllegalArgumentException_default("Crop rectangle does not fit within image data.");
        return _this;
      }
      return RGBLuminanceSource2.prototype.getRow = function(y, row) {
        if (y < 0 || y >= this.getHeight())
          throw new IllegalArgumentException_default("Requested row is outside the image: " + y);
        var width = this.getWidth();
        (row == null || row.length < width) && (row = new Uint8ClampedArray(width));
        var offset = (y + this.top) * this.dataWidth + this.left;
        return System_default.arraycopy(this.luminances, offset, row, 0, width), row;
      }, RGBLuminanceSource2.prototype.getMatrix = function() {
        var width = this.getWidth(), height = this.getHeight();
        if (width === this.dataWidth && height === this.dataHeight)
          return this.luminances;
        var area = width * height, matrix = new Uint8ClampedArray(area), inputOffset = this.top * this.dataWidth + this.left;
        if (width === this.dataWidth)
          return System_default.arraycopy(this.luminances, inputOffset, matrix, 0, area), matrix;
        for (var y = 0; y < height; y++) {
          var outputOffset = y * width;
          System_default.arraycopy(this.luminances, inputOffset, matrix, outputOffset, width), inputOffset += this.dataWidth;
        }
        return matrix;
      }, RGBLuminanceSource2.prototype.isCropSupported = function() {
        return !0;
      }, RGBLuminanceSource2.prototype.crop = function(left, top, width, height) {
        return new RGBLuminanceSource2(this.luminances, width, height, this.dataWidth, this.dataHeight, this.left + left, this.top + top);
      }, RGBLuminanceSource2.prototype.invert = function() {
        return new InvertedLuminanceSource_default(this);
      }, RGBLuminanceSource2;
    })(LuminanceSource_default)
  ), RGBLuminanceSource_default = RGBLuminanceSource;

  // ../tools/node_modules/@zxing/library/esm/core/Binarizer.js
  var Binarizer = (
    /** @class */
    (function() {
      function Binarizer2(source) {
        this.source = source;
      }
      return Binarizer2.prototype.getLuminanceSource = function() {
        return this.source;
      }, Binarizer2.prototype.getWidth = function() {
        return this.source.getWidth();
      }, Binarizer2.prototype.getHeight = function() {
        return this.source.getHeight();
      }, Binarizer2;
    })()
  ), Binarizer_default = Binarizer;

  // ../tools/node_modules/@zxing/library/esm/core/common/BitMatrix.js
  var BitMatrix = (
    /** @class */
    (function() {
      function BitMatrix2(width, height, rowSize, bits) {
        if (this.width = width, this.height = height, this.rowSize = rowSize, this.bits = bits, height == null && (height = width), this.height = height, width < 1 || height < 1)
          throw new IllegalArgumentException_default("Both dimensions must be greater than 0");
        rowSize == null && (rowSize = width + 31 >> 5), this.rowSize = rowSize, bits == null && (this.bits = new Int32Array(this.rowSize * this.height));
      }
      return BitMatrix2.parseFromBooleanArray = function(image) {
        for (var height = image.length, width = image[0].length, bits = new BitMatrix2(width, height), i = 0; i < height; i++)
          for (var imageI = image[i], j = 0; j < width; j++)
            imageI[j] && bits.set(j, i);
        return bits;
      }, BitMatrix2.parseFromString = function(stringRepresentation, setString, unsetString) {
        if (stringRepresentation === null)
          throw new IllegalArgumentException_default("stringRepresentation cannot be null");
        for (var bits = new Array(stringRepresentation.length), bitsPos = 0, rowStartPos = 0, rowLength = -1, nRows = 0, pos = 0; pos < stringRepresentation.length; )
          if (stringRepresentation.charAt(pos) === `
` || stringRepresentation.charAt(pos) === "\r") {
            if (bitsPos > rowStartPos) {
              if (rowLength === -1)
                rowLength = bitsPos - rowStartPos;
              else if (bitsPos - rowStartPos !== rowLength)
                throw new IllegalArgumentException_default("row lengths do not match");
              rowStartPos = bitsPos, nRows++;
            }
            pos++;
          } else if (stringRepresentation.substring(pos, pos + setString.length) === setString)
            pos += setString.length, bits[bitsPos] = !0, bitsPos++;
          else if (stringRepresentation.substring(pos, pos + unsetString.length) === unsetString)
            pos += unsetString.length, bits[bitsPos] = !1, bitsPos++;
          else
            throw new IllegalArgumentException_default("illegal character encountered: " + stringRepresentation.substring(pos));
        if (bitsPos > rowStartPos) {
          if (rowLength === -1)
            rowLength = bitsPos - rowStartPos;
          else if (bitsPos - rowStartPos !== rowLength)
            throw new IllegalArgumentException_default("row lengths do not match");
          nRows++;
        }
        for (var matrix = new BitMatrix2(rowLength, nRows), i = 0; i < bitsPos; i++)
          bits[i] && matrix.set(Math.floor(i % rowLength), Math.floor(i / rowLength));
        return matrix;
      }, BitMatrix2.prototype.get = function(x, y) {
        var offset = y * this.rowSize + (x >> 5);
        return (this.bits[offset] >>> (x & 31) & 1) !== 0;
      }, BitMatrix2.prototype.set = function(x, y) {
        var offset = y * this.rowSize + (x >> 5);
        this.bits[offset] |= 1 << (x & 31) & 4294967295;
      }, BitMatrix2.prototype.unset = function(x, y) {
        var offset = y * this.rowSize + (x >> 5);
        this.bits[offset] &= ~(1 << (x & 31) & 4294967295);
      }, BitMatrix2.prototype.flip = function(x, y) {
        var offset = y * this.rowSize + (x >> 5);
        this.bits[offset] ^= 1 << (x & 31) & 4294967295;
      }, BitMatrix2.prototype.xor = function(mask) {
        if (this.width !== mask.getWidth() || this.height !== mask.getHeight() || this.rowSize !== mask.getRowSize())
          throw new IllegalArgumentException_default("input matrix dimensions do not match");
        for (var rowArray = new BitArray_default((this.width >> 5) + 1), rowSize = this.rowSize, bits = this.bits, y = 0, height = this.height; y < height; y++)
          for (var offset = y * rowSize, row = mask.getRow(y, rowArray).getBitArray(), x = 0; x < rowSize; x++)
            bits[offset + x] ^= row[x];
      }, BitMatrix2.prototype.clear = function() {
        this.bits.fill(0);
      }, BitMatrix2.prototype.setRegion = function(left, top, width, height) {
        if (top < 0 || left < 0)
          throw new IllegalArgumentException_default("Left and top must be nonnegative");
        if (height < 1 || width < 1)
          throw new IllegalArgumentException_default("Height and width must be at least 1");
        var right = left + width, bottom = top + height;
        if (bottom > this.height || right > this.width)
          throw new IllegalArgumentException_default("The region must fit inside the matrix");
        for (var rowSize = this.rowSize, bits = this.bits, y = top; y < bottom; y++)
          for (var offset = y * rowSize, x = left; x < right; x++)
            bits[offset + (x >> 5)] |= 1 << (x & 31) & 4294967295;
      }, BitMatrix2.prototype.getRow = function(y, row) {
        row == null || row.getSize() < this.width ? row = new BitArray_default(this.width) : row.clear();
        for (var rowSize = this.rowSize, bits = this.bits, offset = y * rowSize, x = 0; x < rowSize; x++)
          row.setBulk(x * 32, bits[offset + x]);
        return row;
      }, BitMatrix2.prototype.setRow = function(y, row) {
        System_default.arraycopy(row.getBitArray(), 0, this.bits, y * this.rowSize, this.rowSize);
      }, BitMatrix2.prototype.rotate180 = function() {
        for (var width = this.getWidth(), height = this.getHeight(), topRow = new BitArray_default(width), bottomRow = new BitArray_default(width), i = 0, length_1 = Math.floor((height + 1) / 2); i < length_1; i++)
          topRow = this.getRow(i, topRow), bottomRow = this.getRow(height - 1 - i, bottomRow), topRow.reverse(), bottomRow.reverse(), this.setRow(i, bottomRow), this.setRow(height - 1 - i, topRow);
      }, BitMatrix2.prototype.getEnclosingRectangle = function() {
        for (var width = this.width, height = this.height, rowSize = this.rowSize, bits = this.bits, left = width, top = height, right = -1, bottom = -1, y = 0; y < height; y++)
          for (var x32 = 0; x32 < rowSize; x32++) {
            var theBits = bits[y * rowSize + x32];
            if (theBits !== 0) {
              if (y < top && (top = y), y > bottom && (bottom = y), x32 * 32 < left) {
                for (var bit = 0; (theBits << 31 - bit & 4294967295) === 0; )
                  bit++;
                x32 * 32 + bit < left && (left = x32 * 32 + bit);
              }
              if (x32 * 32 + 31 > right) {
                for (var bit = 31; !(theBits >>> bit); )
                  bit--;
                x32 * 32 + bit > right && (right = x32 * 32 + bit);
              }
            }
          }
        return right < left || bottom < top ? null : Int32Array.from([left, top, right - left + 1, bottom - top + 1]);
      }, BitMatrix2.prototype.getTopLeftOnBit = function() {
        for (var rowSize = this.rowSize, bits = this.bits, bitsOffset = 0; bitsOffset < bits.length && bits[bitsOffset] === 0; )
          bitsOffset++;
        if (bitsOffset === bits.length)
          return null;
        for (var y = bitsOffset / rowSize, x = bitsOffset % rowSize * 32, theBits = bits[bitsOffset], bit = 0; (theBits << 31 - bit & 4294967295) === 0; )
          bit++;
        return x += bit, Int32Array.from([x, y]);
      }, BitMatrix2.prototype.getBottomRightOnBit = function() {
        for (var rowSize = this.rowSize, bits = this.bits, bitsOffset = bits.length - 1; bitsOffset >= 0 && bits[bitsOffset] === 0; )
          bitsOffset--;
        if (bitsOffset < 0)
          return null;
        for (var y = Math.floor(bitsOffset / rowSize), x = Math.floor(bitsOffset % rowSize) * 32, theBits = bits[bitsOffset], bit = 31; !(theBits >>> bit); )
          bit--;
        return x += bit, Int32Array.from([x, y]);
      }, BitMatrix2.prototype.getWidth = function() {
        return this.width;
      }, BitMatrix2.prototype.getHeight = function() {
        return this.height;
      }, BitMatrix2.prototype.getRowSize = function() {
        return this.rowSize;
      }, BitMatrix2.prototype.equals = function(o) {
        if (!(o instanceof BitMatrix2))
          return !1;
        var other = o;
        return this.width === other.width && this.height === other.height && this.rowSize === other.rowSize && Arrays_default.equals(this.bits, other.bits);
      }, BitMatrix2.prototype.hashCode = function() {
        var hash = this.width;
        return hash = 31 * hash + this.width, hash = 31 * hash + this.height, hash = 31 * hash + this.rowSize, hash = 31 * hash + Arrays_default.hashCode(this.bits), hash;
      }, BitMatrix2.prototype.toString = function(setString, unsetString, lineSeparator) {
        return setString === void 0 && (setString = "X "), unsetString === void 0 && (unsetString = "  "), lineSeparator === void 0 && (lineSeparator = `
`), this.buildToString(setString, unsetString, lineSeparator);
      }, BitMatrix2.prototype.buildToString = function(setString, unsetString, lineSeparator) {
        for (var result = new StringBuilder_default(), y = 0, height = this.height; y < height; y++) {
          for (var x = 0, width = this.width; x < width; x++)
            result.append(this.get(x, y) ? setString : unsetString);
          result.append(lineSeparator);
        }
        return result.toString();
      }, BitMatrix2.prototype.clone = function() {
        return new BitMatrix2(this.width, this.height, this.rowSize, this.bits.slice());
      }, BitMatrix2;
    })()
  ), BitMatrix_default = BitMatrix;

  // ../tools/node_modules/@zxing/library/esm/core/common/GlobalHistogramBinarizer.js
  var __extends19 = /* @__PURE__ */ (function() {
    var extendStatics = function(d, b) {
      return extendStatics = Object.setPrototypeOf || { __proto__: [] } instanceof Array && function(d2, b2) {
        d2.__proto__ = b2;
      } || function(d2, b2) {
        for (var p in b2) Object.prototype.hasOwnProperty.call(b2, p) && (d2[p] = b2[p]);
      }, extendStatics(d, b);
    };
    return function(d, b) {
      if (typeof b != "function" && b !== null)
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
      extendStatics(d, b);
      function __() {
        this.constructor = d;
      }
      d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
  })(), GlobalHistogramBinarizer = (
    /** @class */
    (function(_super) {
      __extends19(GlobalHistogramBinarizer2, _super);
      function GlobalHistogramBinarizer2(source) {
        var _this = _super.call(this, source) || this;
        return _this.luminances = GlobalHistogramBinarizer2.EMPTY, _this.buckets = new Int32Array(GlobalHistogramBinarizer2.LUMINANCE_BUCKETS), _this;
      }
      return GlobalHistogramBinarizer2.prototype.getBlackRow = function(y, row) {
        var source = this.getLuminanceSource(), width = source.getWidth();
        row == null || row.getSize() < width ? row = new BitArray_default(width) : row.clear(), this.initArrays(width);
        for (var localLuminances = source.getRow(y, this.luminances), localBuckets = this.buckets, x = 0; x < width; x++)
          localBuckets[(localLuminances[x] & 255) >> GlobalHistogramBinarizer2.LUMINANCE_SHIFT]++;
        var blackPoint = GlobalHistogramBinarizer2.estimateBlackPoint(localBuckets);
        if (width < 3)
          for (var x = 0; x < width; x++)
            (localLuminances[x] & 255) < blackPoint && row.set(x);
        else
          for (var left = localLuminances[0] & 255, center = localLuminances[1] & 255, x = 1; x < width - 1; x++) {
            var right = localLuminances[x + 1] & 255;
            (center * 4 - left - right) / 2 < blackPoint && row.set(x), left = center, center = right;
          }
        return row;
      }, GlobalHistogramBinarizer2.prototype.getBlackMatrix = function() {
        var source = this.getLuminanceSource(), width = source.getWidth(), height = source.getHeight(), matrix = new BitMatrix_default(width, height);
        this.initArrays(width);
        for (var localBuckets = this.buckets, y = 1; y < 5; y++)
          for (var row = Math.floor(height * y / 5), localLuminances_1 = source.getRow(row, this.luminances), right = Math.floor(width * 4 / 5), x = Math.floor(width / 5); x < right; x++) {
            var pixel = localLuminances_1[x] & 255;
            localBuckets[pixel >> GlobalHistogramBinarizer2.LUMINANCE_SHIFT]++;
          }
        for (var blackPoint = GlobalHistogramBinarizer2.estimateBlackPoint(localBuckets), localLuminances = source.getMatrix(), y = 0; y < height; y++)
          for (var offset = y * width, x = 0; x < width; x++) {
            var pixel = localLuminances[offset + x] & 255;
            pixel < blackPoint && matrix.set(x, y);
          }
        return matrix;
      }, GlobalHistogramBinarizer2.prototype.createBinarizer = function(source) {
        return new GlobalHistogramBinarizer2(source);
      }, GlobalHistogramBinarizer2.prototype.initArrays = function(luminanceSize) {
        this.luminances.length < luminanceSize && (this.luminances = new Uint8ClampedArray(luminanceSize)), this.buckets.fill(0);
      }, GlobalHistogramBinarizer2.estimateBlackPoint = function(buckets) {
        for (var numBuckets = buckets.length, maxBucketCount = 0, firstPeak = 0, firstPeakSize = 0, x = 0; x < numBuckets; x++)
          buckets[x] > firstPeakSize && (firstPeak = x, firstPeakSize = buckets[x]), buckets[x] > maxBucketCount && (maxBucketCount = buckets[x]);
        for (var secondPeak = 0, secondPeakScore = 0, x = 0; x < numBuckets; x++) {
          var distanceToBiggest = x - firstPeak, score = buckets[x] * distanceToBiggest * distanceToBiggest;
          score > secondPeakScore && (secondPeak = x, secondPeakScore = score);
        }
        if (firstPeak > secondPeak) {
          var temp = firstPeak;
          firstPeak = secondPeak, secondPeak = temp;
        }
        if (secondPeak - firstPeak <= numBuckets / 16)
          throw new NotFoundException_default();
        for (var bestValley = secondPeak - 1, bestValleyScore = -1, x = secondPeak - 1; x > firstPeak; x--) {
          var fromFirst = x - firstPeak, score = fromFirst * fromFirst * (secondPeak - x) * (maxBucketCount - buckets[x]);
          score > bestValleyScore && (bestValley = x, bestValleyScore = score);
        }
        return bestValley << GlobalHistogramBinarizer2.LUMINANCE_SHIFT;
      }, GlobalHistogramBinarizer2.LUMINANCE_BITS = 5, GlobalHistogramBinarizer2.LUMINANCE_SHIFT = 8 - GlobalHistogramBinarizer2.LUMINANCE_BITS, GlobalHistogramBinarizer2.LUMINANCE_BUCKETS = 1 << GlobalHistogramBinarizer2.LUMINANCE_BITS, GlobalHistogramBinarizer2.EMPTY = Uint8ClampedArray.from([0]), GlobalHistogramBinarizer2;
    })(Binarizer_default)
  ), GlobalHistogramBinarizer_default = GlobalHistogramBinarizer;

  // ../tools/node_modules/@zxing/library/esm/core/BinaryBitmap.js
  var BinaryBitmap = (
    /** @class */
    (function() {
      function BinaryBitmap2(binarizer) {
        if (this.binarizer = binarizer, binarizer === null)
          throw new IllegalArgumentException_default("Binarizer must be non-null.");
      }
      return BinaryBitmap2.prototype.getWidth = function() {
        return this.binarizer.getWidth();
      }, BinaryBitmap2.prototype.getHeight = function() {
        return this.binarizer.getHeight();
      }, BinaryBitmap2.prototype.getBlackRow = function(y, row) {
        return this.binarizer.getBlackRow(y, row);
      }, BinaryBitmap2.prototype.getBlackMatrix = function() {
        return (this.matrix === null || this.matrix === void 0) && (this.matrix = this.binarizer.getBlackMatrix()), this.matrix;
      }, BinaryBitmap2.prototype.isCropSupported = function() {
        return this.binarizer.getLuminanceSource().isCropSupported();
      }, BinaryBitmap2.prototype.crop = function(left, top, width, height) {
        var newSource = this.binarizer.getLuminanceSource().crop(left, top, width, height);
        return new BinaryBitmap2(this.binarizer.createBinarizer(newSource));
      }, BinaryBitmap2.prototype.isRotateSupported = function() {
        return this.binarizer.getLuminanceSource().isRotateSupported();
      }, BinaryBitmap2.prototype.rotateCounterClockwise = function() {
        var newSource = this.binarizer.getLuminanceSource().rotateCounterClockwise();
        return new BinaryBitmap2(this.binarizer.createBinarizer(newSource));
      }, BinaryBitmap2.prototype.rotateCounterClockwise45 = function() {
        var newSource = this.binarizer.getLuminanceSource().rotateCounterClockwise45();
        return new BinaryBitmap2(this.binarizer.createBinarizer(newSource));
      }, BinaryBitmap2.prototype.toString = function() {
        try {
          return this.getBlackMatrix().toString();
        } catch {
          return "";
        }
      }, BinaryBitmap2;
    })()
  ), BinaryBitmap_default = BinaryBitmap;

  // scripts/scan-entry.js
  globalThis.readGroceryCode = ({ data, width, height }) => {
    let luma = new Uint8ClampedArray(width * height);
    for (let p = 0, k = 0; p < luma.length; p++, k += 4) luma[p] = data[k] + 2 * data[k + 1] + data[k + 2] >> 2;
    let image = new BinaryBitmap_default(new GlobalHistogramBinarizer_default(new RGBLuminanceSource_default(luma, width, height)));
    try {
      return new MultiFormatUPCEANReader_default(/* @__PURE__ */ new Map()).decode(image, /* @__PURE__ */ new Map()).getText();
    } catch {
      return "";
    }
  };
})();
