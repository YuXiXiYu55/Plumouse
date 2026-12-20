using System;
using System.ComponentModel;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace Plumouse
{
    // Reuse one premultiplied, top-down bitmap. Only the rectangle enclosing
    // live particles is sent to the desktop compositor.
    internal sealed class Layer : NativeWindow, IDisposable
    {
        const int WS_EX_LAYERED=0x80000, WS_EX_TRANSPARENT=0x20, WS_EX_TOOLWINDOW=0x80,
            WS_EX_NOACTIVATE=0x08000000, WS_EX_TOPMOST=8;
        [StructLayout(LayoutKind.Sequential)]
        struct Header
        {
            public int size, width, height;
            public ushort planes, depth;
            public int compression, imageSize, x, y, used, important;
        }
        [StructLayout(LayoutKind.Sequential)]
        struct Blend { public byte operation, flags, opacity, alpha; }
        [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
        [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
        [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr value);
        [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc, IntPtr obj);
        [DllImport("gdi32.dll",SetLastError=true)]
        static extern IntPtr CreateDIBSection(IntPtr dc, ref Header info, uint usage, out IntPtr pixels, IntPtr file, uint offset);
        [DllImport("user32.dll",SetLastError=true)]
        static extern bool UpdateLayeredWindow(IntPtr h,IntPtr screen,ref Point position,ref Size size,
            IntPtr dc,ref Point origin,uint key,ref Blend blend,uint flags);
        [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h,int how);
        IntPtr dc, dib, old;
        Bitmap surface;
        Graphics graphics;
        bool shown;

        public Layer()
        {
            CreateHandle(new CreateParams {
                Style=unchecked((int)0x80000000),
                ExStyle=WS_EX_LAYERED|WS_EX_TRANSPARENT|WS_EX_TOOLWINDOW|WS_EX_NOACTIVATE|WS_EX_TOPMOST
            });
            dc=CreateCompatibleDC(IntPtr.Zero);
            if (dc==IntPtr.Zero) { DestroyHandle(); throw new Win32Exception(); }
        }

        public Graphics Begin(Rectangle rect)
        {
            if (surface==null || surface.Width<rect.Width || surface.Height<rect.Height)
            {
                int w=Math.Max(surface==null?0:surface.Width,(rect.Width+127)&~127);
                int h=Math.Max(surface==null?0:surface.Height,(rect.Height+127)&~127);
                ReleaseBuffer();
                var info=new Header {size=40,width=w,height=-h,planes=1,depth=32};
                IntPtr pixels;
                dib=CreateDIBSection(dc,ref info,0,out pixels,IntPtr.Zero,0);
                if (dib==IntPtr.Zero) throw new Win32Exception();
                old=SelectObject(dc,dib);
                surface=new Bitmap(w,h,w*4,PixelFormat.Format32bppPArgb,pixels);
                graphics=Graphics.FromImage(surface);
                graphics.SmoothingMode=SmoothingMode.AntiAlias;
                graphics.InterpolationMode=InterpolationMode.Bilinear;
            }
            graphics.ResetTransform();
            graphics.CompositingMode=CompositingMode.SourceCopy;
            graphics.FillRectangle(Brushes.Transparent,0,0,rect.Width,rect.Height);
            graphics.CompositingMode=CompositingMode.SourceOver;
            graphics.TranslateTransform(-rect.X,-rect.Y);
            return graphics;
        }

        public void Present(Rectangle rect)
        {
            graphics.Flush();
            var dst=rect.Location;
            var src=Point.Empty;
            var size=rect.Size;
            var blend=new Blend {opacity=255,alpha=1};
            if (!UpdateLayeredWindow(Handle,IntPtr.Zero,ref dst,ref size,dc,ref src,0,ref blend,2))
                throw new Win32Exception();
            if (!shown) { ShowWindow(Handle,4); shown=true; }
        }
        public void Hide()
        {
            if (shown) ShowWindow(Handle,0);
            shown=false;
        }
        void ReleaseBuffer()
        {
            if (graphics!=null) graphics.Dispose();
            if (surface!=null) surface.Dispose();
            if (dib!=IntPtr.Zero) { SelectObject(dc,old); DeleteObject(dib); }
            graphics=null;surface=null;dib=IntPtr.Zero;
        }
        public void Dispose()
        {
            Hide();ReleaseBuffer();
            if (dc!=IntPtr.Zero) { DeleteDC(dc);dc=IntPtr.Zero; }
            if (Handle!=IntPtr.Zero) DestroyHandle();
        }
    }
}
