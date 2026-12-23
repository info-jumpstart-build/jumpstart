
using System;


namespace jumptest
{
   
    public interface IDataSourceUserLogic : IDataSourceLogic
    {
        // User-defined methods
    }

    public class DataSourceUserLogic : DataSourceLogic, IDataSourceUserLogic
    {
        public DataSourceUserLogic()
        {
           
        }
        
    }
}

