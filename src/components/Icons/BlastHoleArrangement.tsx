import { iconImageStyle } from '../../styles/iconStyles';
function BlastHoleArrangement({ size, isActive }: { size: number, isActive?: boolean   }) {
  const styles = {
    ...iconImageStyle,
    filter: isActive ? 
      "brightness(0) saturate(100%) invert(21%) sepia(90%) saturate(5000%) hue-rotate(214deg) brightness(94%) contrast(102%)" : 
      iconImageStyle.filter,
    transform: isActive ? 'scale(1.01) translateY(-3px)' : 'scale(1)',
    transition: 'all 0.3s ease',
    boxShadow: isActive ? '0 4px 8px rgba(24, 144, 255, 0.3)' : 'none',
    borderRadius: isActive ? '8px' : '0',
    padding: '0 5px 6px',
  };
  
      return (
        <img 
        src="/images/logo/一键布孔.png" 
        alt="Logo"  
        style={styles}
      />
    )
  }
  
  export default BlastHoleArrangement