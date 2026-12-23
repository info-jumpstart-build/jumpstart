
using System;


namespace jumptest
{
   
    public interface ISqlUserLogic : ISqlLogic
    {
        // User-defined methods
    }

    public class SqlUserLogic : SqlLogic, ISqlUserLogic
    {
        public SqlUserLogic()
        {
           
        }
        
    }
}

