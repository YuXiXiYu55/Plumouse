using System;
using System.ComponentModel;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

namespace Plumouse
{
    // A Windows .ani is a RIFF container with complete .cur files in the fram list.
    // The static path takes an RT_CURSOR resource (hotspot + DIB) directly.
    internal static class CursorArt
    {
        [DllImport("user32.dll", SetLastError = true)]
        static extern IntPtr CreateIconFromResourceEx(byte[] bytes, int count, bool icon,
            uint version, int width, int height, uint flags);
        [DllImport("user32.dll")]
        internal static extern bool DestroyCursor(IntPtr cursor);

        public static IntPtr Create(Configuration config, int size)
        {
            byte[] bytes = Encode(config, size);
            var handle = CreateIconFromResourceEx(bytes, bytes.Length, false, 0x30000, size, size, 0);
            if (handle == IntPtr.Zero) throw new Win32Exception();
            return handle;
        }

        public static int Hotspot(int coord, int size)
        {
            return (coord * size + 128) / 256;
        }

        static byte[] Encode(Configuration config, int size)
        {
            config.Validate();
            if (size < 24 || size > 256) throw new ArgumentOutOfRangeException("size");
            int x = Hotspot(config.Art.tip[0], size), y = Hotspot(config.Art.tip[1], size);
            using (var stream = Assets.Open("cursor" + config.theme + ".png"))
            using (var sheet = new Bitmap(stream))
            using (var buffer = new MemoryStream())
            using (var writer = new BinaryWriter(buffer))
            {
                if (config.calm)
                {
                    writer.Write((ushort)x); writer.Write((ushort)y);
                    WriteDib(writer, sheet, 0, size);
                }
                else
                {
                    var riff = Chunk(writer, "RIFF");
                    Tag(writer, "ACON");
                    Tag(writer, "anih");
                    foreach (int value in new[] {36,36,16,16,0,0,0,0,config.theme == 2 ? 4 : 7,1})
                        writer.Write(value);
                    var list = Chunk(writer, "LIST");
                    Tag(writer, "fram");
                    for (int i = 0; i < 16; i++)
                    {
                        var icon = Chunk(writer, "icon");
                        writer.Write((ushort)0); writer.Write((ushort)2); writer.Write((ushort)1);
                        writer.Write((byte)size); writer.Write((byte)size); writer.Write((ushort)0);
                        writer.Write((ushort)x); writer.Write((ushort)y);
                        writer.Write(40 + size * (size * 4 + MaskStride(size)));
                        writer.Write(22);
                        WriteDib(writer, sheet, i, size);
                        EndChunk(writer, icon);
                    }
                    EndChunk(writer, list);
                    EndChunk(writer, riff);
                }
                return buffer.ToArray();
            }
        }

        static void Tag(BinaryWriter w, string id) { w.Write(Encoding.ASCII.GetBytes(id)); }
        static long Chunk(BinaryWriter w, string id)
        {
            Tag(w, id);
            w.Write(0);
            return w.BaseStream.Position;
        }
        static void EndChunk(BinaryWriter w, long start)
        {
            long end = w.BaseStream.Position;
            w.BaseStream.Position = start - 4;
            w.Write((int)(end - start));
            w.BaseStream.Position = end;
        }
        static int MaskStride(int size) { return ((size + 31) / 32) * 4; }

        static void WriteDib(BinaryWriter w, Bitmap sheet, int frame, int n)
        {
            w.Write(40); w.Write(n); w.Write(n * 2);
            w.Write((ushort)1); w.Write((ushort)32);
            w.Write(0); w.Write(n*n*4);
            for (int i=0; i<4; i++) w.Write(0);
            using (var scaled = new Bitmap(n, n, PixelFormat.Format32bppArgb))
            {
                using (var g = Graphics.FromImage(scaled))
                {
                    g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    g.PixelOffsetMode = PixelOffsetMode.Half;
                    g.DrawImage(sheet, new Rectangle(0,0,n,n), frame%4*192, frame/4*192,
                        192,192,GraphicsUnit.Pixel);
                }
                var pixels = scaled.LockBits(new Rectangle(0,0,n,n), ImageLockMode.ReadOnly, scaled.PixelFormat);
                try
                {
                    var row = new byte[n*4];
                    int stride = MaskStride(n);
                    var mask = new byte[stride*n];
                    for (int y=0; y<n; y++)
                    {
                        Marshal.Copy(IntPtr.Add(pixels.Scan0, (n-1-y)*pixels.Stride), row, 0, row.Length);
                        w.Write(row);
                        for (int x=0; x<n; x++)
                            if (row[4*x+3] == 0) mask[y*stride+x/8] |= (byte)(128 >> (x%8));
                    }
                    w.Write(mask);
                }
                finally { scaled.UnlockBits(pixels); }
            }
        }
    }
}
