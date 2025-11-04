import cairosvg
import os

def svg_to_png_icons(svg_file, output_dir="."):
    """
    将SVG文件转换为不同尺寸的PNG图标
    
    参数:
        svg_file: 输入的SVG文件路径
        output_dir: 输出目录，默认为当前目录
    """
    
    # 确保输出目录存在
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)
    
    # 定义需要生成的图标尺寸
    icon_sizes = {
        "icon16.png": 16,
        "icon48.png": 48, 
        "icon128.png": 128
    }
    
    # 为每个尺寸生成PNG图标
    for filename, size in icon_sizes.items():
        output_path = os.path.join(output_dir, filename)
        
        try:
            # 使用cairosvg转换SVG到PNG
            cairosvg.svg2png(
                url=svg_file,
                write_to=output_path,
                output_width=size,
                output_height=size
            )
            print(f"成功生成: {output_path}")
            
        except Exception as e:
            print(f"生成 {filename} 时出错: {e}")

# 使用方法
if __name__ == "__main__":
    # 指定你的SVG文件路径
    svg_file_path = "icon.svg"  # 修改为你的SVG文件路径
    
    # 指定输出目录（可选）
    output_directory = "images"  # 可以修改为其他目录，如 "icons"
    
    # 执行转换
    svg_to_png_icons(svg_file_path, output_directory)